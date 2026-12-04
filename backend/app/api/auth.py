from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_csrf_header
from app.core.config import settings
from app.core.database import get_db_session
from app.core.limiter import limiter
from app.core.security import REFRESH_COOKIE_NAME, REFRESH_COOKIE_PATH
from app.models.user import User
from app.schemas.auth import (
    AuthResponse,
    GoogleAuthRequest,
    LoginRequest,
    RegisterRequest,
    UserPublic,
)
from app.services.auth_service import (
    login_google_user,
    login_user,
    logout_user_session,
    refresh_user_session,
    register_user,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_refresh_cookie(response: Response, raw_token: str) -> None:
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=raw_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path=REFRESH_COOKIE_PATH,
        max_age=settings.refresh_token_expire_days * 86400,
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path=REFRESH_COOKIE_PATH,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
async def register(
    request: Request,
    payload: RegisterRequest,
    response: Response,
    session: AsyncSession = Depends(get_db_session),
) -> AuthResponse:
    user, access_token, raw_refresh = await register_user(session, payload)
    _set_refresh_cookie(response, raw_refresh)
    return AuthResponse(access_token=access_token, user=UserPublic.model_validate(user))


@router.post("/login", response_model=AuthResponse)
@limiter.limit("10/minute")
async def login(
    request: Request,
    payload: LoginRequest,
    response: Response,
    session: AsyncSession = Depends(get_db_session),
) -> AuthResponse:
    user, access_token, raw_refresh = await login_user(session, payload)
    _set_refresh_cookie(response, raw_refresh)
    return AuthResponse(access_token=access_token, user=UserPublic.model_validate(user))


@router.post("/google", response_model=AuthResponse)
@limiter.limit("10/minute")
async def login_with_google(
    request: Request,
    payload: GoogleAuthRequest,
    response: Response,
    session: AsyncSession = Depends(get_db_session),
) -> AuthResponse:
    user, access_token, raw_refresh = await login_google_user(session, payload.credential)
    _set_refresh_cookie(response, raw_refresh)
    return AuthResponse(access_token=access_token, user=UserPublic.model_validate(user))


@router.post("/refresh", response_model=AuthResponse, dependencies=[Depends(require_csrf_header)])
@limiter.limit("30/minute")
async def refresh(
    request: Request,
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=REFRESH_COOKIE_NAME),
    session: AsyncSession = Depends(get_db_session),
) -> AuthResponse | JSONResponse:
    try:
        user, access_token, new_raw_refresh = await refresh_user_session(session, refresh_token)
    except HTTPException as exc:
        error_response = JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail},
        )
        _clear_refresh_cookie(error_response)
        return error_response
    _set_refresh_cookie(response, new_raw_refresh)
    return AuthResponse(access_token=access_token, user=UserPublic.model_validate(user))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(require_csrf_header)])
async def logout(
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=REFRESH_COOKIE_NAME),
    session: AsyncSession = Depends(get_db_session),
) -> None:
    await logout_user_session(session, refresh_token)
    _clear_refresh_cookie(response)


@router.get("/me", response_model=UserPublic)
async def get_me(current_user: User = Depends(get_current_user)) -> UserPublic:
    return UserPublic.model_validate(current_user)
