from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Slot
from app.db.repositories.resource_repo import ResourceRepository
from app.db.repositories.slot_repo import SlotRepository


class SlotService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.slot_repo = SlotRepository(db)
        self.resource_repo = ResourceRepository(db)

    async def list_slots(
        self,
        resource_id: int | None,
        slot_date: date | None,
        status: str | None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[Slot], int]:
        offset = (page - 1) * page_size
        return await self.slot_repo.list_slots(resource_id, slot_date, status, offset, page_size)

    async def generate_slots(
        self,
        resource_id: int,
        start_date: date,
        end_date: date,
        slot_duration_minutes: int = 60,
        start_hour: int = 9,
        end_hour: int = 18,
    ) -> list[Slot]:
        resource = await self.resource_repo.get_by_id(resource_id)
        if resource is None:
            return []

        slots: list[Slot] = []
        current_date = start_date
        duration = timedelta(minutes=slot_duration_minutes)

        while current_date <= end_date:
            slot_start = datetime.combine(current_date, time(start_hour, 0), tzinfo=timezone.utc)
            day_end = datetime.combine(current_date, time(end_hour, 0), tzinfo=timezone.utc)

            while slot_start + duration <= day_end:
                slot_end = slot_start + duration
                slots.append(
                    Slot(
                        resource_id=resource_id,
                        start_time=slot_start,
                        end_time=slot_end,
                        status="free",
                    )
                )
                slot_start = slot_end

            current_date += timedelta(days=1)

        if slots:
            return await self.slot_repo.create_slots(slots)
        return []
