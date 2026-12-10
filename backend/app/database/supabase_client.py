from functools import lru_cache
from supabase import Client, create_client
from app.core.config import get_settings


@lru_cache()
def get_supabase_admin() -> Client:
    """Return Supabase client using service role key for backend operations."""
    settings = get_settings()
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured."
        )
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
