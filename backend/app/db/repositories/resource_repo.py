from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models import Resource, ResourceCategory


class ResourceRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_active(self) -> list[Resource]:
        result = await self.db.execute(
            select(Resource)
            .options(selectinload(Resource.category))
            .where(Resource.status == "active")
            .order_by(Resource.id)
        )
        return list(result.scalars().all())

    async def get_by_id(self, resource_id: int) -> Resource | None:
        result = await self.db.execute(
            select(Resource).options(selectinload(Resource.category)).where(Resource.id == resource_id)
        )
        return result.scalar_one_or_none()

    async def create(
        self,
        title: str,
        description: str | None,
        capacity: int,
        location: str | None,
        category_id: int | None,
    ) -> Resource:
        resource = Resource(
            title=title,
            description=description,
            capacity=capacity,
            location=location,
            category_id=category_id,
        )
        self.db.add(resource)
        await self.db.flush()
        await self.db.refresh(resource)
        return resource

    async def deactivate(self, resource_id: int) -> Resource | None:
        resource = await self.get_by_id(resource_id)
        if resource is None:
            return None
        resource.status = "inactive"
        await self.db.flush()
        await self.db.refresh(resource)
        return resource

    async def list_categories(self) -> list[ResourceCategory]:
        result = await self.db.execute(select(ResourceCategory).order_by(ResourceCategory.id))
        return list(result.scalars().all())

    async def get_category_by_id(self, category_id: int) -> ResourceCategory | None:
        result = await self.db.execute(select(ResourceCategory).where(ResourceCategory.id == category_id))
        return result.scalar_one_or_none()

    async def create_category(self, name: str, description: str | None = None) -> ResourceCategory:
        category = ResourceCategory(name=name, description=description)
        self.db.add(category)
        await self.db.flush()
        await self.db.refresh(category)
        return category
