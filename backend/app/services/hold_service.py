from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.repositories.slot_repo import SlotRepository
from app.schemas import HoldResponse


class HoldService:
    HOLD_KEY_PREFIX = "hold:"

    def __init__(self, db: AsyncSession, redis: Redis):
        self.db = db
        self.redis = redis
        self.slot_repo = SlotRepository(db)

    def _hold_key(self, slot_id: int) -> str:
        return f"{self.HOLD_KEY_PREFIX}{slot_id}"

    async def create_hold(self, slot_id: int, user_id: int) -> HoldResponse:
        slot = await self.slot_repo.get_by_id(slot_id, for_update=True)
        if slot is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Slot not found")
        if slot.status != "free":
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Slot is not available")

        hold_key = self._hold_key(slot_id)
        acquired = await self.redis.set(hold_key, str(user_id), nx=True, ex=settings.HOLD_TTL_SECONDS)
        if not acquired:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Slot already held or booked",
            )

        try:
            updated = await self.slot_repo.get_by_id(slot_id, for_update=True)
            if updated is None or updated.status != "free":
                await self.redis.delete(hold_key)
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Slot is not available")
            await self.slot_repo.update_status(updated, "hold")
        except HTTPException:
            raise
        except Exception:
            await self.redis.delete(hold_key)
            raise

        expires_at = datetime.now(UTC) + timedelta(seconds=settings.HOLD_TTL_SECONDS)
        return HoldResponse(slot_id=slot_id, expires_at=expires_at)

    async def release_hold(self, slot_id: int) -> None:
        await self.redis.delete(self._hold_key(slot_id))

    async def get_hold_user(self, slot_id: int) -> int | None:
        value = await self.redis.get(self._hold_key(slot_id))
        return int(value) if value is not None else None
