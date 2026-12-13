from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import current_person
from app.core.db import get_session
from app.models.church import Person
from app.schemas.setup import VerificationConditionList, VerificationConditionOut
from app.services import admission

router = APIRouter(prefix="/trust-model", tags=["trust-model"])


@router.get("/conditions")
def conditions(
    _: Annotated[Person, Depends(current_person("pending"))],
    db: Annotated[Session, Depends(get_session)],
) -> VerificationConditionList:
    """The conditions the OWNER set when Skills was set up, in order (docs/verification.md, "What
    verified means"). Every verifier confirms each of them before admitting anyone, so anyone who
    has joined may read them. Empty when Skills was set up without them."""
    return VerificationConditionList(
        items=[
            VerificationConditionOut(position=i, wording=w)
            for i, w in enumerate(admission.current_conditions(db), start=1)
        ]
    )
