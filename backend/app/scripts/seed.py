import asyncio
import sys
from datetime import date, timedelta
from decimal import Decimal
from typing import Any

from sqlalchemy import select, update

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.models.maintenance_log import MaintenanceLog
from app.models.maintenance_schedule import MaintenanceSchedule
from app.models.motorcycle import Motorcycle
from app.models.user import User

DEMO_MOTORCYCLES: list[dict[str, Any]] = [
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


def _build_demo_maintenance(today: date) -> dict[tuple[str, str], dict[str, list[dict[str, Any]]]]:
    return {
        ("KTM", "300 EXC TPI"): {
            "schedules": [
                {
                    "category": "oil_change",
                    "title": "Cambio de aceite de cambio y motor",
                    "interval_hours": Decimal("15.0"),
                    "interval_months": 6,
                    "warning_hours": Decimal("3.0"),
                    "warning_days": 20,
                    "last_done_date": today - timedelta(days=48),
                    "last_done_km": 5910,
                    "last_done_hours": Decimal("164.0"),
                    "notes": "Usar 800 ml de Motorex Top Speed 15W-50 y limpiar el imán del tapón.",
                },
                {
                    "category": "air_filter",
                    "title": "Limpieza y engrase de filtro de aire",
                    "interval_hours": Decimal("10.0"),
                    "warning_hours": Decimal("2.0"),
                    "last_done_date": today - timedelta(days=14),
                    "last_done_km": 6210,
                    "last_done_hours": Decimal("174.0"),
                    "notes": "Revisar labios de la caja del filtro tras salidas con polvo.",
                },
                {
                    "category": "valve_clearance",
                    "title": "Revisión de pistón y válvulas de escape",
                    "interval_hours": Decimal("40.0"),
                    "warning_hours": Decimal("5.0"),
                    "last_done_date": today - timedelta(days=80),
                    "last_done_km": 5620,
                    "last_done_hours": Decimal("155.0"),
                    "notes": "Comprobar tolerancia de cilindro y limpieza de válvula de escape.",
                },
                {
                    "category": "suspension",
                    "title": "Mantenimiento de horquilla WP Xplor",
                    "interval_hours": Decimal("50.0"),
                    "interval_months": 12,
                    "warning_hours": Decimal("8.0"),
                    "warning_days": 30,
                    "last_done_date": today - timedelta(days=95),
                    "last_done_km": 5480,
                    "last_done_hours": Decimal("150.0"),
                    "notes": "Sustituir retenes SKF y aceite SAE 4.",
                },
            ],
            "logs": [
                {
                    "category": "air_filter",
                    "schedule_title": "Limpieza y engrase de filtro de aire",
                    "title": "Limpieza y engrase de filtro de aire",
                    "performed_at": today - timedelta(days=14),
                    "odometer_km": 6210,
                    "engine_hours": Decimal("174.0"),
                    "cost": Decimal("14.90"),
                    "performed_by": "diy",
                    "parts_used": "Aceite de filtro Twin Air Bio y grasa de borde",
                    "notes": "Filtro montado nuevo de repuesto tras ruta polvorienta.",
                },
                {
                    "category": "oil_change",
                    "schedule_title": "Cambio de aceite de cambio y motor",
                    "title": "Cambio de aceite de caja de cambios",
                    "performed_at": today - timedelta(days=48),
                    "odometer_km": 5910,
                    "engine_hours": Decimal("164.0"),
                    "cost": Decimal("28.50"),
                    "performed_by": "diy",
                    "parts_used": "Motorex Top Speed 15W-50 (1 L) y arandela de cobre",
                    "notes": "Aceite salido limpio, apenas viruta fina en el tornillo magnético.",
                },
                {
                    "category": "valve_clearance",
                    "schedule_title": "Revisión de pistón y válvulas de escape",
                    "title": "Cambio de pistón Vertex y juntas",
                    "performed_at": today - timedelta(days=80),
                    "odometer_km": 5620,
                    "engine_hours": Decimal("155.0"),
                    "cost": Decimal("265.00"),
                    "performed_by": "workshop",
                    "workshop_name": "Enduro Norte Motorsport",
                    "parts_used": "Kit pistón Vertex medida A, jaula agujas y juego de juntas",
                    "notes": "Cilindro medido dentro de tolerancia de fábrica; rodaje de 2 depósitos.",
                },
                {
                    "category": "suspension",
                    "schedule_title": "Mantenimiento de horquilla WP Xplor",
                    "title": "Retenes SKF y aceite horquilla delantera",
                    "performed_at": today - timedelta(days=95),
                    "odometer_km": 5480,
                    "engine_hours": Decimal("150.0"),
                    "cost": Decimal("145.00"),
                    "performed_by": "workshop",
                    "workshop_name": "Suspensiones RaceTech",
                    "parts_used": "Retenes SKF verdes, guardapolvos y aceite WP SAE 4",
                    "notes": "Ajustado clicker de compresión a 12 y rebote a 14.",
                },
            ],
        },
        ("Yamaha", "MT-07"): {
            "schedules": [
                {
                    "category": "oil_change",
                    "title": "Cambio de aceite y filtro",
                    "interval_km": 6000,
                    "interval_months": 12,
                    "warning_km": 500,
                    "warning_days": 30,
                    "last_done_date": today - timedelta(days=210),
                    "last_done_km": 18200,
                    "notes": "Yamalube 10W-40 (2,6 L con filtro) y arandela nueva.",
                },
                {
                    "category": "chain_sprockets",
                    "title": "Kit de arrastre (cadena, piñón y corona)",
                    "interval_km": 20000,
                    "warning_km": 1500,
                    "last_done_date": today - timedelta(days=150),
                    "last_done_km": 19500,
                    "notes": "Engrasar cada 500 km y revisar holgura entre 51 y 56 mm.",
                },
                {
                    "category": "brakes",
                    "title": "Líquido y pastillas de freno",
                    "interval_months": 24,
                    "warning_days": 30,
                    "last_done_date": today - timedelta(days=110),
                    "last_done_km": 20900,
                    "notes": "Usar DOT 4 y comprobar grosor mínimo de pastillas delanteras.",
                },
                {
                    "category": "itv",
                    "title": "Inspección técnica (ITV)",
                    "interval_months": 24,
                    "warning_days": 45,
                    "last_done_date": today - timedelta(days=760),
                    "last_done_km": 12400,
                    "notes": "Comprobar catadióptrico trasero, luces e inclinación de matrícula.",
                },
            ],
            "logs": [
                {
                    "category": "brakes",
                    "schedule_title": "Líquido y pastillas de freno",
                    "title": "Pastillas Brembo delanteras y purgado DOT 4",
                    "performed_at": today - timedelta(days=110),
                    "odometer_km": 20900,
                    "cost": Decimal("118.00"),
                    "performed_by": "workshop",
                    "workshop_name": "Motos Serrano",
                    "parts_used": "Pastillas Brembo SA sinterizadas y líquido Motul RBF 600",
                    "notes": "Tacto de maneta firme y discos comprobados sin alabeo.",
                },
                {
                    "category": "chain_sprockets",
                    "schedule_title": "Kit de arrastre (cadena, piñón y corona)",
                    "title": "Sustitución de kit de arrastre DID 525",
                    "performed_at": today - timedelta(days=150),
                    "odometer_km": 19500,
                    "cost": Decimal("215.00"),
                    "performed_by": "workshop",
                    "workshop_name": "Motos Serrano",
                    "parts_used": "Cadena DID 525 VX3 reforzada, piñón JT 16 y corona 43",
                    "notes": "Alineación de rueda trasera revisada y tensado inicial correcto.",
                },
                {
                    "category": "oil_change",
                    "schedule_title": "Cambio de aceite y filtro",
                    "title": "Cambio de aceite Yamalube 10W-40 y filtro",
                    "performed_at": today - timedelta(days=210),
                    "odometer_km": 18200,
                    "cost": Decimal("64.50"),
                    "performed_by": "diy",
                    "parts_used": "Yamalube 10W-40 (3 L) y filtro Hiflofiltro HF204",
                    "notes": "Nivel verificado en caliente por el ojo de buey sin fugas.",
                },
            ],
        },
    }


async def seed_demo_data() -> int:
    password = settings.demo_user_password.strip()
    if not password:
        print(
            "Error: falta DEMO_USER_PASSWORD en el archivo .env. Configúrala antes de ejecutar el seed."
        )
        return 1

    email = settings.demo_user_email.strip().lower()
    today = date.today()
    maintenance_by_moto = _build_demo_maintenance(today)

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

        seeded_motos: dict[tuple[str, str], Motorcycle] = {}

        for moto_data in DEMO_MOTORCYCLES:
            moto_key = (moto_data["brand"], moto_data["model"])
            existing = await session.scalar(
                select(Motorcycle).where(
                    Motorcycle.user_id == user.id,
                    Motorcycle.brand == moto_data["brand"],
                    Motorcycle.model == moto_data["model"],
                )
            )
            if existing is not None:
                print(f"Moto ya existente: {moto_data['brand']} {moto_data['model']}")
                seeded_motos[moto_key] = existing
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
            await session.flush()
            seeded_motos[moto_key] = moto
            print(f"Moto creada: {moto_data['brand']} {moto_data['model']}")

        created_schedules = 0
        created_logs = 0

        for moto_key, bundles in maintenance_by_moto.items():
            moto = seeded_motos.get(moto_key)
            if moto is None:
                continue

            schedules_by_title: dict[str, MaintenanceSchedule] = {}
            for sch_data in bundles["schedules"]:
                existing_schedule = await session.scalar(
                    select(MaintenanceSchedule).where(
                        MaintenanceSchedule.motorcycle_id == moto.id,
                        MaintenanceSchedule.category == sch_data["category"],
                        MaintenanceSchedule.title == sch_data["title"],
                    )
                )
                if existing_schedule is not None:
                    schedules_by_title[existing_schedule.title] = existing_schedule
                    continue

                schedule = MaintenanceSchedule(
                    motorcycle_id=moto.id,
                    category=sch_data["category"],
                    title=sch_data["title"],
                    interval_km=sch_data.get("interval_km"),
                    interval_hours=sch_data.get("interval_hours"),
                    interval_months=sch_data.get("interval_months"),
                    warning_km=sch_data.get("warning_km", 500),
                    warning_hours=sch_data.get("warning_hours", Decimal("5.0")),
                    warning_days=sch_data.get("warning_days", 30),
                    last_done_date=sch_data.get("last_done_date"),
                    last_done_km=sch_data.get("last_done_km"),
                    last_done_hours=sch_data.get("last_done_hours"),
                    is_active=True,
                    notes=sch_data.get("notes"),
                )
                session.add(schedule)
                await session.flush()
                schedules_by_title[schedule.title] = schedule
                created_schedules += 1

            for log_data in bundles["logs"]:
                existing_log = await session.scalar(
                    select(MaintenanceLog).where(
                        MaintenanceLog.motorcycle_id == moto.id,
                        MaintenanceLog.category == log_data["category"],
                        MaintenanceLog.title == log_data["title"],
                    )
                )
                if existing_log is not None:
                    continue

                linked_schedule = schedules_by_title.get(log_data.get("schedule_title", ""))
                log = MaintenanceLog(
                    motorcycle_id=moto.id,
                    schedule_id=linked_schedule.id if linked_schedule is not None else None,
                    category=log_data["category"],
                    title=log_data["title"],
                    performed_at=log_data["performed_at"],
                    odometer_km=log_data.get("odometer_km"),
                    engine_hours=log_data.get("engine_hours"),
                    cost=log_data.get("cost"),
                    performed_by=log_data.get("performed_by", "diy"),
                    workshop_name=log_data.get("workshop_name"),
                    parts_used=log_data.get("parts_used"),
                    notes=log_data.get("notes"),
                )
                session.add(log)
                created_logs += 1

        await session.commit()
        print(
            f"Seed de mantenimientos completado: {created_schedules} intervalos y {created_logs} registros nuevos."
        )

    return 0


def main() -> None:
    exit_code = asyncio.run(seed_demo_data())
    sys.exit(exit_code)


if __name__ == "__main__":
    main()
