from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models import Booking, Slot


class BookingRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, booking_id: int) -> Booking | None:
        result = await self.db.execute(
            select(Booking)
            .options(selectinload(Booking.slot).selectinload(Slot.resource), selectinload(Booking.user))
            .where(Booking.id == booking_id)
        )
        return result.scalar_one_or_none()

    async def create(self, user_id: int, slot_id: int, note: str | None = None) -> Booking:
        booking = Booking(user_id=user_id, slot_id=slot_id, status="active", note=note)
        self.db.add(booking)
        await self.db.flush()
        await self.db.refresh(booking)
        return booking

    async def list_by_user(self, user_id: int) -> list[Booking]:
        result = await self.db.execute(
            select(Booking)
            .options(selectinload(Booking.slot).selectinload(Slot.resource))
            .where(Booking.user_id == user_id)
            .order_by(Booking.created_at.desc())
        )
        return list(result.scalars().all())

    async def list_all(self, search: str | None = None) -> list[Booking]:
        from app.db.models import User

        query = (
            select(Booking)
            .options(
                selectinload(Booking.slot).selectinload(Slot.resource),
                selectinload(Booking.user),
            )
            .order_by(Booking.created_at.desc())
        )
        if search:
            query = query.join(Booking.user).where(User.email.ilike(f"%{search}%"))
        result = await self.db.execute(query)
        return list(result.scalars().all())

    async def cancel(self, booking: Booking) -> Booking:
        booking.status = "cancelled"
        await self.db.flush()
        await self.db.refresh(booking)
        return booking
