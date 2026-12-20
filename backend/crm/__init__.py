from fastapi import APIRouter

from backend.crm import activities, contacts, dashboard, deals, organizations, pipeline

router = APIRouter()
for part in (organizations, contacts, deals, activities, pipeline, dashboard):
    router.include_router(part.router)
