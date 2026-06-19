from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models import Slot


class SlotRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, slot_id: int, for_update: bool = False) -> Slot | None:
        query = select(Slot).where(Slot.id == slot_id)
        if for_update:
            query = query.with_for_update()
        result = await self.db.execute(query)
        return result.scalar_one_or_none()

    async def list_slots(
        self,
        resource_id: int | None = None,
        slot_date: date | None = None,
        status: str | None = None,
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[list[Slot], int]:
        query = select(Slot)
        count_query = select(func.count()).select_from(Slot)

        if resource_id is not None:
            query = query.where(Slot.resource_id == resource_id)
            count_query = count_query.where(Slot.resource_id == resource_id)
        if slot_date is not None:
            day_start = datetime.combine(slot_date, time.min, tzinfo=timezone.utc)
            day_end = day_start + timedelta(days=1)
            query = query.where(Slot.start_time >= day_start, Slot.start_time < day_end)
            count_query = count_query.where(Slot.start_time >= day_start, Slot.start_time < day_end)
        if status is not None:
            query = query.where(Slot.status == status)
            count_query = count_query.where(Slot.status == status)

        total_result = await self.db.execute(count_query)
        total = total_result.scalar_one()

        result = await self.db.execute(
            query.order_by(Slot.start_time).offset(offset).limit(limit)
        )
        return list(result.scalars().all()), total

    async def update_status(self, slot: Slot, status: str) -> Slot:
        slot.status = status
        await self.db.flush()
        await self.db.refresh(slot)
        return slot

    async def create_slots(self, slots: list[Slot]) -> list[Slot]:
        self.db.add_all(slots)
        await self.db.flush()
        return slots

    async def get_by_id_with_resource(self, slot_id: int) -> Slot | None:
        result = await self.db.execute(
            select(Slot).options(selectinload(Slot.resource)).where(Slot.id == slot_id)
        )
        return result.scalar_one_or_none()
