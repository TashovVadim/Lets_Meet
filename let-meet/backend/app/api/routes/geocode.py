"""Geocoding helpers: thin proxy around Nominatim (OSM) for the map picker.

Yandex map tiles are rendered client-side via the Yandex Maps JS API,
while address lookup / search goes through this proxy so the client
never talks to external services directly (and we can add caching later).
"""

import logging
from typing import Any

import httpx
from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel

from app.api.deps import CurrentUser

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/geocode", tags=["geocode"])

NOMINATIM_BASE = "https://nominatim.openstreetmap.org"
USER_AGENT = "LetsMeet/0.1 (meetup planning app)"
TIMEOUT = 10.0


class ReverseOut(BaseModel):
    address: str | None
    name: str | None
    latitude: float
    longitude: float


class SearchItemOut(BaseModel):
    name: str
    address: str | None
    latitude: float
    longitude: float


def _short_name(item: dict[str, Any]) -> str | None:
    """Pick the most human-friendly short name from a Nominatim result."""
    name = item.get("name") or ""
    if name:
        return name[:120]
    address = item.get("address") or {}
    for key in ("house_number", "road", "footway", "pedestrian", "square"):
        if address.get(key):
            road = address.get("road") or address.get(key)
            house = address.get("house_number")
            return f"{road}, {house}" if house else road
    return None


@router.get("/reverse", response_model=ReverseOut)
async def reverse_geocode(
    user: CurrentUser,
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
) -> ReverseOut:
    """Address for a map point (reverse geocoding)."""
    try:
        async with httpx.AsyncClient(
            timeout=TIMEOUT,
            headers={"User-Agent": USER_AGENT, "Accept-Language": "ru"},
        ) as client:
            resp = await client.get(
                f"{NOMINATIM_BASE}/reverse",
                params={
                    "lat": lat,
                    "lon": lon,
                    "format": "jsonv2",
                    "zoom": 18,
                    "accept-language": "ru",
                },
            )
            resp.raise_for_status()
            data = resp.json()
    except Exception:
        logger.warning("Reverse geocode failed", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Не удалось определить адрес",
        ) from None

    return ReverseOut(
        address=data.get("display_name"),
        name=_short_name(data),
        latitude=lat,
        longitude=lon,
    )


@router.get("/search", response_model=list[SearchItemOut])
async def search_places(
    user: CurrentUser,
    q: str = Query(..., min_length=3, max_length=200),
    near_lat: float | None = Query(default=None, ge=-90, le=90),
    near_lon: float | None = Query(default=None, ge=-180, le=180),
) -> list[SearchItemOut]:
    """Search places by name (forward geocoding)."""
    params: dict[str, Any] = {
        "q": q,
        "format": "jsonv2",
        "limit": 5,
        "accept-language": "ru",
    }
    if near_lat is not None and near_lon is not None:
        # Bias results towards the map viewport, Nominatim style.
        d = 0.5
        params["viewbox"] = f"{near_lon - d},{near_lat + d},{near_lon + d},{near_lat - d}"
    try:
        async with httpx.AsyncClient(
            timeout=TIMEOUT,
            headers={"User-Agent": USER_AGENT},
        ) as client:
            resp = await client.get(f"{NOMINATIM_BASE}/search", params=params)
            resp.raise_for_status()
            items: list[dict[str, Any]] = resp.json()
    except Exception:
        logger.warning("Place search failed", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Поиск недоступен",
        ) from None

    return [
        SearchItemOut(
            name=(item.get("name") or item.get("display_name", ""))[:120],
            address=item.get("display_name"),
            latitude=float(item["lat"]),
            longitude=float(item["lon"]),
        )
        for item in items
    ]
