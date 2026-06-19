from fastapi import HTTPException, status
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Booking, User
from app.db.repositories.booking_repo import BookingRepository
from app.db.repositories.slot_repo import SlotRepository
from app.schemas import BookingResponse
from app.services.hold_service import HoldService


def booking_to_response(booking: Booking) -> BookingResponse:
    slot = booking.slot
    resource = slot.resource if slot else None
    user = booking.user if hasattr(booking, "user") and booking.user else None
    return BookingResponse(
        id=booking.id,
        user_id=booking.user_id,
        slot_id=booking.slot_id,
        status=booking.status,
        note=booking.note,
        confirmed_at=booking.confirmed_at,
        created_at=booking.created_at,
        resource_title=resource.title if resource else None,
        slot_start=slot.start_time if slot else None,
        slot_end=slot.end_time if slot else None,
        user_email=user.email if user else None,
    )


class BookingService:
    def __init__(self, db: AsyncSession, redis: Redis):
        self.db = db
        self.redis = redis
        self.booking_repo = BookingRepository(db)
        self.slot_repo = SlotRepository(db)
        self.hold_service = HoldService(db, redis)

    async def confirm_booking(self, slot_id: int, user: User, note: str | None = None) -> BookingResponse:
        hold_user = await self.hold_service.get_hold_user(slot_id)
        if hold_user is None or hold_user != user.id:
            raise HTTPException(status_code=status.HTTP_410_GONE, detail="Hold expired or not owned by user")

        slot = await self.slot_repo.get_by_id(slot_id, for_update=True)
        if slot is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Slot not found")
        if slot.status != "hold":
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Slot is not on hold")

        booking = await self.booking_repo.create(user_id=user.id, slot_id=slot_id, note=note)
        await self.slot_repo.update_status(slot, "booked")
        await self.hold_service.release_hold(slot_id)

        full_booking = await self.booking_repo.get_by_id(booking.id)
        assert full_booking is not None
        return booking_to_response(full_booking)

    async def cancel_booking(self, booking_id: int, user: User) -> BookingResponse:
        booking = await self.booking_repo.get_by_id(booking_id)
        if booking is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")
        if booking.user_id != user.id and user.role != "admin":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
        if booking.status != "active":
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Booking is not active")

        await self.booking_repo.cancel(booking)
        slot = await self.slot_repo.get_by_id(booking.slot_id, for_update=True)
        if slot is not None:
            await self.slot_repo.update_status(slot, "free")
        await self.hold_service.release_hold(booking.slot_id)

        full_booking = await self.booking_repo.get_by_id(booking_id)
        assert full_booking is not None
        return booking_to_response(full_booking)

    async def list_my_bookings(self, user_id: int) -> list[BookingResponse]:
        bookings = await self.booking_repo.list_by_user(user_id)
        return [booking_to_response(b) for b in bookings]

    async def list_all_bookings(self, search: str | None = None) -> list[BookingResponse]:
        bookings = await self.booking_repo.list_all(search)
        return [booking_to_response(b) for b in bookings]
