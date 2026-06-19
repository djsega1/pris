from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_admin, get_current_user, get_db
from app.db.models import User
from app.db.repositories.resource_repo import ResourceRepository
from app.schemas import ResourceCreate, ResourceResponse, SlotGenerateRequest
from app.services.slot_service import SlotService

router = APIRouter(prefix="/resources", tags=["resources"])


def resource_to_response(resource) -> ResourceResponse:
    return ResourceResponse(
        id=resource.id,
        title=resource.title,
        description=resource.description,
        capacity=resource.capacity,
        location=resource.location,
        status=resource.status,
        category_id=resource.category_id,
        category_name=resource.category.name if resource.category else None,
        created_at=resource.created_at,
    )


@router.get("", response_model=list[ResourceResponse])
async def list_resources(db: AsyncSession = Depends(get_db)):
    repo = ResourceRepository(db)
    resources = await repo.list_active()
    return [resource_to_response(r) for r in resources]


@router.get("/{resource_id}", response_model=ResourceResponse)
async def get_resource(resource_id: int, db: AsyncSession = Depends(get_db)):
    repo = ResourceRepository(db)
    resource = await repo.get_by_id(resource_id)
    if resource is None or resource.status != "active":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found")
    return resource_to_response(resource)


@router.post("", response_model=ResourceResponse, status_code=status.HTTP_201_CREATED)
async def create_resource(
    body: ResourceCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    repo = ResourceRepository(db)
    resource = await repo.create(
        title=body.title,
        description=body.description,
        capacity=body.capacity,
        location=body.location,
        category_id=body.category_id,
    )
    resource = await repo.get_by_id(resource.id)
    assert resource is not None
    return resource_to_response(resource)


@router.delete("/{resource_id}", response_model=ResourceResponse)
async def deactivate_resource(
    resource_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    repo = ResourceRepository(db)
    resource = await repo.deactivate(resource_id)
    if resource is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found")
    return resource_to_response(resource)


@router.post("/{resource_id}/slots/generate", status_code=status.HTTP_201_CREATED)
async def generate_slots(
    resource_id: int,
    body: SlotGenerateRequest,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    repo = ResourceRepository(db)
    resource = await repo.get_by_id(resource_id)
    if resource is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found")

    start = date.fromisoformat(body.start_date)
    end = date.fromisoformat(body.end_date)
    service = SlotService(db)
    slots = await service.generate_slots(
        resource_id=resource_id,
        start_date=start,
        end_date=end,
        slot_duration_minutes=body.slot_duration_minutes,
        start_hour=body.start_hour,
        end_hour=body.end_hour,
    )
    return {"created": len(slots)}
