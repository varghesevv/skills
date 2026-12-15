from typing import Annotated

from pydantic import StringConstraints

# A public area in a few words, such as "Al Barsha, near the Mall of the Emirates": where a home
# group meets, or where someone asking to be placed in a group lives. Never an address.
Area = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
