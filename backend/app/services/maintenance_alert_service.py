import calendar
from dataclasses import dataclass
from datetime import date

from app.models.maintenance_schedule import MaintenanceSchedule
from app.models.motorcycle import Motorcycle
from app.schemas.maintenance import AlertDimension, AlertEvaluation, AlertStatus

STATUS_PRIORITY: dict[AlertStatus, int] = {
    "overdue": 2,
    "upcoming": 1,
    "ok": 0,
}


@dataclass(frozen=True)
class _DimensionResult:
    dimension: AlertDimension
    status: AlertStatus
    reason: str
    progress_percent: float


def add_months(base_date: date, months: int) -> date:
    total_months = (base_date.month - 1) + months
    year = base_date.year + total_months // 12
    month = (total_months % 12) + 1
    day = min(base_date.day, calendar.monthrange(year, month)[1])
    return date(year, month, day)


def _format_km(value: int) -> str:
    return f"{value:,}".replace(",", ".") + " km"


def _format_hours(value: float) -> str:
    rounded = round(value, 1)
    if rounded.is_integer():
        return f"{int(rounded)} h"
    return f"{rounded:.1f}".replace(".", ",") + " h"


def _format_days(value: int) -> str:
    return "1 día" if value == 1 else f"{value} días"


def evaluate_schedule_alert(
    schedule: MaintenanceSchedule,
    motorcycle: Motorcycle,
    *,
    today: date | None = None,
) -> AlertEvaluation:
    ref_today = today or date.today()
    has_history = any(
        value is not None
        for value in (
            schedule.last_done_km,
            schedule.last_done_hours,
            schedule.last_done_date,
        )
    )

    dimensions: list[_DimensionResult] = []
    next_due_km: int | None = None
    remaining_km: int | None = None
    next_due_hours: float | None = None
    remaining_hours: float | None = None
    next_due_date: date | None = None
    remaining_days: int | None = None

    if schedule.interval_km is not None:
        base_km = schedule.last_done_km if schedule.last_done_km is not None else 0
        next_due_km = base_km + schedule.interval_km
        remaining_km = next_due_km - motorcycle.current_km
        consumed_km = max(0, motorcycle.current_km - base_km)
        pct_km = round((consumed_km / schedule.interval_km) * 100.0, 1)

        if remaining_km <= 0:
            status_km: AlertStatus = "overdue"
            reason_km = (
                "Vencido ahora por kilómetros"
                if remaining_km == 0
                else f"Vencido hace {_format_km(abs(remaining_km))}"
            )
        elif remaining_km <= schedule.warning_km:
            status_km = "upcoming"
            reason_km = f"Faltan {_format_km(remaining_km)}"
        else:
            status_km = "ok"
            reason_km = f"Faltan {_format_km(remaining_km)}"

        dimensions.append(_DimensionResult("km", status_km, reason_km, pct_km))

    if schedule.interval_hours is not None:
        interval_h = float(schedule.interval_hours)
        warning_h = float(schedule.warning_hours)
        base_h = float(schedule.last_done_hours) if schedule.last_done_hours is not None else 0.0
        next_due_hours = round(base_h + interval_h, 1)
        remaining_hours = round(next_due_hours - float(motorcycle.current_hours), 1)
        consumed_h = max(0.0, float(motorcycle.current_hours) - base_h)
        pct_h = round((consumed_h / interval_h) * 100.0, 1)

        if remaining_hours <= 0:
            status_h: AlertStatus = "overdue"
            reason_h = (
                "Vencido ahora por horas"
                if remaining_hours == 0
                else f"Vencido hace {_format_hours(abs(remaining_hours))}"
            )
        elif remaining_hours <= warning_h:
            status_h = "upcoming"
            reason_h = f"Faltan {_format_hours(remaining_hours)}"
        else:
            status_h = "ok"
            reason_h = f"Faltan {_format_hours(remaining_hours)}"

        dimensions.append(_DimensionResult("hours", status_h, reason_h, pct_h))

    if schedule.interval_months is not None:
        base_date = schedule.last_done_date or (
            motorcycle.created_at.date() if motorcycle.created_at else ref_today
        )
        next_due_date = add_months(base_date, schedule.interval_months)
        remaining_days = (next_due_date - ref_today).days
        total_span = max(1, (next_due_date - base_date).days)
        consumed_days = max(0, (ref_today - base_date).days)
        pct_days = round((consumed_days / total_span) * 100.0, 1)

        if remaining_days < 0:
            status_d: AlertStatus = "overdue"
            reason_d = f"Vencido hace {_format_days(abs(remaining_days))}"
        elif remaining_days == 0:
            status_d = "overdue"
            reason_d = "Vence hoy"
        elif remaining_days <= schedule.warning_days:
            status_d = "upcoming"
            reason_d = f"En {_format_days(remaining_days)}"
        else:
            status_d = "ok"
            reason_d = f"En {_format_days(remaining_days)}"

        dimensions.append(_DimensionResult("date", status_d, reason_d, pct_days))

    if not dimensions:
        return AlertEvaluation(
            status="ok",
            urgency_reason="Sin intervalo configurado",
            trigger_dimension=None,
            has_history=has_history,
            progress_percent=0.0,
            next_due_km=None,
            remaining_km=None,
            next_due_hours=None,
            remaining_hours=None,
            next_due_date=None,
            remaining_days=None,
        )

    winner = max(
        dimensions,
        key=lambda item: (STATUS_PRIORITY[item.status], item.progress_percent),
    )

    reason = winner.reason
    if not has_history:
        if winner.status == "ok" and winner.progress_percent <= 0.0:
            reason = "Sin historial previo"
        else:
            reason = f"{winner.reason} (sin historial previo)"

    return AlertEvaluation(
        status=winner.status,
        urgency_reason=reason,
        trigger_dimension=winner.dimension,
        has_history=has_history,
        progress_percent=winner.progress_percent,
        next_due_km=next_due_km,
        remaining_km=remaining_km,
        next_due_hours=next_due_hours,
        remaining_hours=remaining_hours,
        next_due_date=next_due_date,
        remaining_days=remaining_days,
    )


def alert_sort_key(alert: AlertEvaluation, title: str = "") -> tuple[int, float, str]:
    return (-STATUS_PRIORITY[alert.status], -alert.progress_percent, title.lower())
