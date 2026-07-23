from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, EmailStr
from app.core.security import (
    hash_password, verify_password, create_access_token, get_current_user,
)
from app.core.logging import get_logger

logger = get_logger("auth")
router = APIRouter(prefix="/auth", tags=["auth"])

_users: dict[str, dict] = {}


class RegisterRequest(BaseModel):
    email: str
    password: str
    name: str = ""


class LoginRequest(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


@router.post("/register", response_model=TokenResponse)
async def register(req: RegisterRequest):
    if req.email in _users:
        raise HTTPException(status_code=400, detail="Email already registered")
    _users[req.email] = {
        "email": req.email,
        "name": req.name,
        "hashed_password": hash_password(req.password),
    }
    token = create_access_token({"sub": req.email, "name": req.name})
    logger.info("user_registered", email=req.email)
    return TokenResponse(
        access_token=token,
        user={"email": req.email, "name": req.name},
    )


@router.post("/login", response_model=TokenResponse)
async def login(req: LoginRequest):
    user = _users.get(req.email)
    if not user or not verify_password(req.password, user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_access_token({"sub": req.email, "name": user["name"]})
    logger.info("user_logged_in", email=req.email)
    return TokenResponse(
        access_token=token,
        user={"email": req.email, "name": user["name"]},
    )


@router.post("/demo")
async def demo_token():
    token = create_access_token({"sub": "demo@raip.local", "name": "Demo User"})
    return TokenResponse(
        access_token=token,
        user={"email": "demo@raip.local", "name": "Demo User"},
    )


@router.get("/me")
async def me(user=Depends(get_current_user)):
    return {"user": user}
