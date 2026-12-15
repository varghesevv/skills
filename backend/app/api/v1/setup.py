from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import client_address
from app.core.config import Settings, get_settings
from app.core.db import get_session
from app.schemas.setup import SetupCodeRequest, SetupRequest, SetupView
from app.services import setup
from app.services.rate_limit import link_lookup_limiter

router = APIRouter(prefix="/setup", tags=["setup"])


@router.post("/lookup")
def lookup(
    body: SetupCodeRequest,
    request: Request,
    db: Annotated[Session, Depends(get_session)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> SetupView:
    """Public, with the one-time setup code from the server log (story S100): the church, the
    people named in the initial config with their placeholder details, and the default wording of
    the verification conditions. A wrong code, or a setup that is complete, is `400
    invalid_setup_code`. Rate limited per IP."""
    link_lookup_limiter.check(client_address(request), settings.link_lookup_max_per_hour)
    return setup.lookup(db, body.code)


@router.post("/complete", status_code=status.HTTP_204_NO_CONTENT)
def complete(
    body: SetupRequest,
    request: Request,
    db: Annotated[Session, Depends(get_session)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> Response:
    """Public, with the setup code: the OWNER's details and password, the real details of every
    leader in the initial config, and the wording of the conditions, which is fixed from then on.
    The code stops working; each leader's set-your-password link is written to the server log.
    The OWNER then signs in as usual."""
    link_lookup_limiter.check(client_address(request), settings.link_lookup_max_per_hour)
    setup.complete(db, settings, body)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
