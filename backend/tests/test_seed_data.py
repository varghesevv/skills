import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Label, ReportSchedule

pytestmark = pytest.mark.db

EXPECTED_LABEL_COUNTS = {
    "skill": 26,  # 5 seeded, 16 more in migrations 0031, 0032, 0034 and 0035, 5 IT in 0051
    "timing": 5,  # Mornings, Office hours, Evenings, Weekends, Any time (migration 0028)
    "language": 6,  # 3 seeded, Arabic, French and Russian in migration 0047
    "skill_level": 3,
}


def test_labels_are_seeded(session: Session) -> None:
    rows = session.execute(select(Label.label_type, func.count()).group_by(Label.label_type)).all()
    assert dict(rows) == EXPECTED_LABEL_COUNTS


def test_report_schedules_are_seeded(session: Session) -> None:
    names = set(session.scalars(select(ReportSchedule.report_name)))
    assert {"signups_daily", "weekly_summary", "monthly_summary"} <= names
    daily = session.scalars(
        select(ReportSchedule).where(ReportSchedule.report_name == "signups_daily")
    ).one()
    assert daily.cron_expression == "5 0 * * *"
    assert daily.timezone == "Asia/Dubai"
    assert daily.is_enabled is True
