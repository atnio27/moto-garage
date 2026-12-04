import asyncio
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import (
    DUMMY_PASSWORD_HASH,
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)
from app.models.refresh_token import RefreshToken
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest

INVALID_CREDENTIALS_MSG = "Correo o contraseña incorrectos"


async def _revoke_active_refresh_tokens(
    session: AsyncSession,
    user_id,
    now: datetime,
) -> None:
    await session.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=now)
    )


async def _issue_session_tokens(session: AsyncSession, user: User) -> tuple[str, str]:
    raw_refresh = generate_refresh_token()
    expires_at = datetime.now(UTC) + timedelta(days=settings.refresh_token_expire_days)
    refresh_row = RefreshToken(
        user_id=user.id,
        token_hash=hash_refresh_token(raw_refresh),
        expires_at=expires_at,
    )
    session.add(refresh_row)
    access_token = create_access_token(user.id, user.role)
    return access_token, raw_refresh


async def register_user(
    session: AsyncSession,
    payload: RegisterRequest,
) -> tuple[User, str, str]:
    existing = await session.scalar(select(User).where(User.email == str(payload.email)))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe una cuenta registrada con ese correo electrónico.",
        )

    hashed = await asyncio.to_thread(hash_password, payload.password)
    user = User(
        email=str(payload.email),
        hashed_password=hashed,
        full_name=payload.full_name,
        role="user",
        is_active=True,
    )
    session.add(user)

    try:
        await session.flush()
        access_token, raw_refresh = await _issue_session_tokens(session, user)
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe una cuenta registrada con ese correo electrónico.",
        ) from exc

    await session.refresh(user)
    return user, access_token, raw_refresh


async def login_user(
    session: AsyncSession,
    payload: LoginRequest,
) -> tuple[User, str, str]:
    user = await session.scalar(select(User).where(User.email == str(payload.email)))
    if user is None or user.hashed_password is None:
        await asyncio.to_thread(verify_password, payload.password, DUMMY_PASSWORD_HASH)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=INVALID_CREDENTIALS_MSG,
        )

    password_valid = await asyncio.to_thread(
        verify_password,
        payload.password,
        user.hashed_password,
    )
    if not password_valid or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=INVALID_CREDENTIALS_MSG,
        )

    access_token, raw_refresh = await _issue_session_tokens(session, user)
    await session.commit()
    return user, access_token, raw_refresh


async def _find_or_link_google_user(
    session: AsyncSession,
    google_sub: str,
    raw_email: str,
    full_name: str,
    avatar_url: str | None,
) -> User:
    now = datetime.now(UTC)
    user = await session.scalar(select(User).where(User.google_id == google_sub))
    if user is not None:
        return user

    user = await session.scalar(select(User).where(User.email == raw_email))
    if user is not None:
        # Al vincular por correo verificado se invalida la contraseña y sesiones previas
        # para evitar que alguien que preregistró el correo sin verificar conserve acceso.
        user.google_id = google_sub
        user.hashed_password = None
        if not user.avatar_url and avatar_url:
            user.avatar_url = avatar_url
        await _revoke_active_refresh_tokens(session, user.id, now)
        await session.flush()
        return user

    user = User(
        email=raw_email,
        hashed_password=None,
        google_id=google_sub,
        full_name=full_name,
        avatar_url=avatar_url,
        role="user",
        is_active=True,
    )
    session.add(user)
    await session.flush()
    return user


async def login_google_user(
    session: AsyncSession,
    credential: str,
) -> tuple[User, str, str]:
    client_id = settings.google_client_id.strip()
    if not client_id:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="El acceso con Google aún no está configurado en el servidor.",
        )

    try:
        id_info = await asyncio.to_thread(
            id_token.verify_oauth2_token,
            credential,
            google_requests.Request(),
            client_id,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No se pudo validar la credencial de Google.",
        ) from exc

    if id_info.get("aud") != client_id or id_info.get("email_verified") is not True:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La cuenta de Google no tiene el correo verificado o no coincide la aplicación.",
        )

    google_sub = str(id_info.get("sub") or "").strip()
    raw_email = str(id_info.get("email") or "").strip().lower()
    if not google_sub or not raw_email:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La respuesta de Google no incluye los datos mínimos de identidad.",
        )

    full_name = str(id_info.get("name") or raw_email.split("@")[0]).strip()[:120]
    avatar_url_raw = id_info.get("picture")
    avatar_url = str(avatar_url_raw).strip()[:500] if avatar_url_raw else None

    try:
        user = await _find_or_link_google_user(
            session,
            google_sub,
            raw_email,
            full_name,
            avatar_url,
        )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Tu cuenta está desactivada.",
            )
        access_token, raw_refresh = await _issue_session_tokens(session, user)
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        user = await _find_or_link_google_user(
            session,
            google_sub,
            raw_email,
            full_name,
            avatar_url,
        )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Tu cuenta está desactivada.",
            ) from exc
        access_token, raw_refresh = await _issue_session_tokens(session, user)
        await session.commit()

    await session.refresh(user)
    return user, access_token, raw_refresh


async def refresh_user_session(
    session: AsyncSession,
    raw_token: str | None,
) -> tuple[User, str, str]:
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No hay sesión activa.",
        )

    token_hash = hash_refresh_token(raw_token)
    # Bloqueo de fila para evitar condiciones de carrera en refrescos simultáneos.
    token_row = await session.scalar(
        select(RefreshToken)
        .where(RefreshToken.token_hash == token_hash)
        .with_for_update()
    )
    if token_row is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sesión no válida.",
        )

    now = datetime.now(UTC)

    # Si alguien reintenta usar un token ya rotado, revocamos todas las sesiones del usuario.
    if token_row.revoked_at is not None:
        await _revoke_active_refresh_tokens(session, token_row.user_id, now)
        await session.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sesión revocada por seguridad. Vuelve a iniciar sesión.",
        )

    if token_row.expires_at <= now:
        token_row.revoked_at = now
        await session.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La sesión ha caducado. Vuelve a iniciar sesión.",
        )

    user = await session.scalar(select(User).where(User.id == token_row.user_id))
    if user is None or not user.is_active:
        token_row.revoked_at = now
        await session.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuario no disponible.",
        )

    token_row.revoked_at = now
    access_token, new_raw_refresh = await _issue_session_tokens(session, user)
    await session.commit()
    return user, access_token, new_raw_refresh


async def logout_user_session(session: AsyncSession, raw_token: str | None) -> None:
    if not raw_token:
        return
    token_hash = hash_refresh_token(raw_token)
    token_row = await session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == token_hash,
            RefreshToken.revoked_at.is_(None),
        )
    )
    if token_row is not None:
        token_row.revoked_at = datetime.now(UTC)
        await session.commit()
