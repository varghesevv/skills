from fastapi import APIRouter

from app.api.v1 import (
    admin_handover,
    admin_invitations,
    app_info,
    auth,
    chat,
    chat_moderation,
    churches,
    freelancers,
    group_invitations,
    group_requests,
    home_groups,
    labels,
    me,
    move_requests,
    owner,
    ratings,
    reports,
    search,
    setup,
    verifier,
    vouching,
    workhosts,
)

api_v1_router = APIRouter(prefix="/api/v1")
ROUTERS = (
    app_info,
    admin_handover,
    admin_invitations,
    auth,
    chat,
    chat_moderation,
    churches,
    group_invitations,
    group_requests,
    home_groups,
    me,
    move_requests,
    owner,
    freelancers,
    workhosts,
    labels,
    ratings,
    search,
    reports,
    setup,
    verifier,
    vouching,
)
for module in ROUTERS:
    api_v1_router.include_router(module.router)
