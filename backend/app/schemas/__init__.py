from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    full_name: str | None = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    id: int
    email: str
    full_name: str | None
    role: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class ResourceCategoryResponse(BaseModel):
    id: int
    name: str
    description: str | None

    model_config = {"from_attributes": True}


class ResourceCreate(BaseModel):
    title: str
    description: str | None = None
    capacity: int = 1
    location: str | None = None
    category_id: int | None = None


class ResourceResponse(BaseModel):
    id: int
    title: str
    description: str | None
    capacity: int
    location: str | None
    status: str
    category_id: int | None
    category_name: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class SlotGenerateRequest(BaseModel):
    start_date: str
    end_date: str
    slot_duration_minutes: int = 60
    start_hour: int = 9
    end_hour: int = 18


class SlotResponse(BaseModel):
    id: int
    resource_id: int
    start_time: datetime
    end_time: datetime
    status: str

    model_config = {"from_attributes": True}


class HoldRequest(BaseModel):
    slot_id: int


class HoldResponse(BaseModel):
    slot_id: int
    expires_at: datetime


class ConfirmRequest(BaseModel):
    slot_id: int
    note: str | None = None


class BookingResponse(BaseModel):
    id: int
    user_id: int
    slot_id: int
    status: str
    note: str | None
    confirmed_at: datetime | None
    created_at: datetime
    resource_title: str | None = None
    slot_start: datetime | None = None
    slot_end: datetime | None = None
    user_email: str | None = None

    model_config = {"from_attributes": True}


class RoleUpdateRequest(BaseModel):
    role: str
