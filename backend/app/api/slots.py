from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_db
from app.schemas import SlotResponse
from app.services.slot_service import SlotService

router = APIRouter(prefix="/slots", tags=["slots"])


@router.get("", response_model=dict)
async def list_slots(
    resource_id: int | None = Query(None),
    slot_date_str: str | None = Query(None, alias="date"),
    status: str | None = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    slot_date = date.fromisoformat(slot_date_str) if slot_date_str else None
    service = SlotService(db)
    slots, total = await service.list_slots(resource_id, slot_date, status, page, page_size)
    return {
        "items": [SlotResponse.model_validate(s) for s in slots],
        "total": total,
        "page": page,
        "page_size": page_size,
    }
