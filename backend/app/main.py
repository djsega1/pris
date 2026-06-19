from contextlib import asynccontextmanager
from datetime import date, timedelta

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.api import admin, auth, bookings, resources, slots
from app.core.config import settings
from app.core.security import hash_password
from app.db.models import Resource, ResourceCategory, User
from app.db.session import async_session_factory, close_redis, engine
from app.services.slot_service import SlotService


async def seed_data() -> None:
    async with async_session_factory() as session:
        result = await session.execute(select(User).where(User.email == "admin@booking.example.com"))
        if result.scalar_one_or_none() is not None:
            return

        admin_user = User(
            email="admin@booking.example.com",
            full_name="Administrator",
            password_hash=hash_password("admin123"),
            role="admin",
        )
        session.add(admin_user)

        cat_meeting = ResourceCategory(name="Переговорная комната", description="Комнаты для встреч")
        cat_workstation = ResourceCategory(name="Рабочее место", description="Рабочие места")
        session.add_all([cat_meeting, cat_workstation])
        await session.flush()

        resources_data = [
            ("Арктика", 8, cat_meeting.id, "Этаж 1"),
            ("Байкал", 12, cat_meeting.id, "Этаж 2"),
            ("Десна", 4, cat_workstation.id, "Этаж 1"),
        ]
        created_resources: list[Resource] = []
        for title, capacity, category_id, location in resources_data:
            resource = Resource(
                title=title,
                capacity=capacity,
                category_id=category_id,
                location=location,
                description=f"Ресурс {title}",
            )
            session.add(resource)
            created_resources.append(resource)

        await session.flush()

        slot_service = SlotService(session)
        today = date.today()
        end = today + timedelta(days=6)
        for resource in created_resources:
            await slot_service.generate_slots(
                resource_id=resource.id,
                start_date=today,
                end_date=end,
                slot_duration_minutes=60,
                start_hour=9,
                end_hour=18,
            )

        await session.commit()


@asynccontextmanager
async def lifespan(app: FastAPI):
    await seed_data()
    yield
    await close_redis()
    await engine.dispose()


app = FastAPI(title="Smart Booking Service", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/v1")
app.include_router(resources.router, prefix="/api/v1")
app.include_router(slots.router, prefix="/api/v1")
app.include_router(bookings.router, prefix="/api/v1")
app.include_router(admin.router, prefix="/api/v1")


@app.get("/health")
async def health():
    return {"status": "ok"}
