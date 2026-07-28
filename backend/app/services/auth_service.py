from datetime import timedelta

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.portal_user import PortalUser
from app.core.security import verify_password, create_access_token, hash_password
from app.core.config import settings


async def authenticate_user(db: AsyncSession, email: str, password: str) -> PortalUser | None:
    result = await db.execute(select(PortalUser).where(PortalUser.email == email))
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        return None
    if not verify_password(password, user.hashed_password):
        return None
    return user


def generate_token(user: PortalUser) -> str:
    return create_access_token(
        data={"sub": user.email, "role": user.role},
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    )
