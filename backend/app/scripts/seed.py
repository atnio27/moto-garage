import asyncio
import sys

from sqlalchemy import select, update

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.models.motorcycle import Motorcycle
from app.models.user import User

DEMO_MOTORCYCLES = [
    {
        "brand": "KTM",
        "model": "300 EXC TPI",
        "nickname": "La naranja",
        "year": 2021,
        "displacement_cc": 293,
        "category": "enduro",
        "color_scheme": "Plásticos naranjas KTM, quilla negra y gráficos de fábrica",
        "license_plate": "4821 LKM",
        "current_km": 6420,
        "current_hours": 182.5,
        "tracking_mode": "both",
        "is_primary": True,
        "specs": {
            "front_tire_bar": 0.9,
            "rear_tire_bar": 0.8,
            "gearing": "13/50",
            "oil_type": "Motorex Cross Power 2T al 1:60",
            "tire_model": "Michelin Enduro Medium",
            "suspension_notes": "WP Xplor: compresión 12 clics, rebote 14; sag trasero 105 mm",
        },
        "setup_notes": (
            "Delante con cámara reforzada a 0,9 bar y detrás con mousse blando tras la última salida por piedra suelta. "
            "En invierno conviene revisar bujía y usar mapa suave si el terreno está embarrado."
        ),
    },
    {
        "brand": "Yamaha",
        "model": "MT-07",
        "nickname": None,
        "year": 2020,
        "displacement_cc": 689,
        "category": "naked",
        "color_scheme": "Gris Ice Fluo con llantas azules",
        "license_plate": "9104 KTZ",
        "current_km": 23850,
        "current_hours": 0.0,
        "tracking_mode": "km",
        "is_primary": False,
        "specs": {
            "front_tire_bar": 2.25,
            "rear_tire_bar": 2.5,
            "gearing": "16/43",
            "oil_type": "Yamalube 10W-40 semisintético",
            "tire_model": "Michelin Road 6",
            "suspension_notes": "Precarga trasera en posición 4 de 7",
        },
        "setup_notes": (
            "Presiones medidas en frío para uso mixto de puerto y ciudad. "
            "Tensado de cadena revisado hace 800 km, holgura correcta a 52 mm."
        ),
    },
]


async def seed_demo_data() -> int:
    password = settings.demo_user_password.strip()
    if not password:
        print(
            "Error: falta DEMO_USER_PASSWORD en el archivo .env. Configúrala antes de ejecutar el seed."
        )
        return 1

    email = settings.demo_user_email.strip().lower()

    async with AsyncSessionLocal() as session:
        user = await session.scalar(select(User).where(User.email == email))
        if user is None:
            user = User(
                email=email,
                hashed_password=hash_password(password),
                full_name="Piloto Demo",
                role="user",
                is_active=True,
            )
            session.add(user)
            await session.flush()
            print(f"Usuario demo creado: {email}")
        else:
            print(f"El usuario demo ya existía: {email}")

        has_primary = (
            await session.scalar(
                select(Motorcycle.id).where(
                    Motorcycle.user_id == user.id,
                    Motorcycle.is_primary.is_(True),
                )
            )
        ) is not None

        for moto_data in DEMO_MOTORCYCLES:
            existing = await session.scalar(
                select(Motorcycle).where(
                    Motorcycle.user_id == user.id,
                    Motorcycle.brand == moto_data["brand"],
                    Motorcycle.model == moto_data["model"],
                )
            )
            if existing is not None:
                print(f"Moto ya existente: {moto_data['brand']} {moto_data['model']}")
                continue

            should_be_primary = bool(moto_data["is_primary"]) and not has_primary
            if should_be_primary:
                await session.execute(
                    update(Motorcycle)
                    .where(Motorcycle.user_id == user.id, Motorcycle.is_primary.is_(True))
                    .values(is_primary=False)
                )
                has_primary = True

            moto = Motorcycle(
                user_id=user.id,
                brand=moto_data["brand"],
                model=moto_data["model"],
                nickname=moto_data["nickname"],
                year=moto_data["year"],
                displacement_cc=moto_data["displacement_cc"],
                category=moto_data["category"],
                color_scheme=moto_data["color_scheme"],
                license_plate=moto_data["license_plate"],
                current_km=moto_data["current_km"],
                current_hours=moto_data["current_hours"],
                tracking_mode=moto_data["tracking_mode"],
                specs=moto_data["specs"],
                setup_notes=moto_data["setup_notes"],
                is_primary=should_be_primary,
            )
            session.add(moto)
            print(f"Moto creada: {moto_data['brand']} {moto_data['model']}")

        await session.commit()

    return 0


def main() -> None:
    exit_code = asyncio.run(seed_demo_data())
    sys.exit(exit_code)


if __name__ == "__main__":
    main()
