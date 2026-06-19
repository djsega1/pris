from fastapi import APIRouter, Depends
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_db, get_redis
from app.db.models import User
from app.schemas import BookingResponse, ConfirmRequest, HoldRequest, HoldResponse
from app.services.booking_service import BookingService
from app.services.hold_service import HoldService

router = APIRouter(prefix="/bookings", tags=["bookings"])


@router.post("/hold", response_model=HoldResponse)
async def hold_slot(
    body: HoldRequest,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    current_user: User = Depends(get_current_user),
):
    service = HoldService(db, redis)
    return await service.create_hold(body.slot_id, current_user.id)


@router.post("/confirm", response_model=BookingResponse)
async def confirm_booking(
    body: ConfirmRequest,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    current_user: User = Depends(get_current_user),
):
    service = BookingService(db, redis)
    return await service.confirm_booking(body.slot_id, current_user, body.note)


@router.delete("/{booking_id}", response_model=BookingResponse)
async def cancel_booking(
    booking_id: int,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    current_user: User = Depends(get_current_user),
):
    service = BookingService(db, redis)
    return await service.cancel_booking(booking_id, current_user)


@router.get("/my", response_model=list[BookingResponse])
async def my_bookings(
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    current_user: User = Depends(get_current_user),
):
    service = BookingService(db, redis)
    return await service.list_my_bookings(current_user.id)
