from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.database import get_db
from app.schemas.auth import (
    RegisterRequest, LoginRequest, TokenResponse,
    UserResponse, UpdatePreferencesRequest
)
from app.services import auth as auth_svc
from app.models.user import User
from app.middleware.auth_guard import get_current_user
from app.middleware.rate_limit import limiter
from app.config import settings

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/register", response_model=UserResponse, status_code=201)
@limiter.limit("10/minute")
async def register(request: Request, body: RegisterRequest, db: AsyncSession = Depends(get_db)):
    existing = await auth_svc.get_user_by_email(db, body.email)
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user = User(
        email=body.email,
        hashed_password=auth_svc.hash_password(body.password),
        full_name=body.full_name,
        role="user",
    )
    db.add(user)
    await db.flush()
    await db.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse)
@limiter.limit("20/minute")
async def login(request: Request, body: LoginRequest, db: AsyncSession = Depends(get_db)):
    user = await auth_svc.authenticate_user(db, body.email, body.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    access_token = auth_svc.create_access_token(user.id, user.role)
    refresh_token = auth_svc.create_refresh_token()
    await auth_svc.store_refresh_token(db, user.id, refresh_token)
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post("/refresh", response_model=TokenResponse)
@limiter.limit("30/minute")
async def refresh(request: Request, refresh_token: str, db: AsyncSession = Depends(get_db)):
    user_id = await auth_svc.validate_refresh_token(db, refresh_token)
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")
    user = await auth_svc.get_user_by_id(db, user_id)
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    await auth_svc.revoke_refresh_token(db, refresh_token)
    new_refresh = auth_svc.create_refresh_token()
    await auth_svc.store_refresh_token(db, user_id, new_refresh)
    return TokenResponse(
        access_token=auth_svc.create_access_token(user.id, user.role),
        refresh_token=new_refresh,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post("/logout")
async def logout(refresh_token: str, db: AsyncSession = Depends(get_db)):
    await auth_svc.revoke_refresh_token(db, refresh_token)
    return {"ok": True}


@router.get("/me", response_model=UserResponse)
async def me(current_user: User = Depends(get_current_user)):
    return current_user


@router.patch("/preferences", response_model=UserResponse)
async def update_preferences(
    body: UpdatePreferencesRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if body.theme is not None:
        current_user.theme = body.theme
    if body.language is not None:
        current_user.language = body.language
    if body.safe_search is not None:
        current_user.safe_search = body.safe_search
    if body.search_history_enabled is not None:
        current_user.search_history_enabled = body.search_history_enabled
    return current_user
