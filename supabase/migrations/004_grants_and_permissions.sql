-- ESPORTS ARENA: Explicit Schema, Table, Sequence, and Function Grants for Supabase PostgREST

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Full backend/admin privileges for service_role
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- Authenticated user privileges (enforced by strict RLS policies)
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT UPDATE (display_name, avatar_color, avatar_url) ON public.profiles TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- Public read access for catalog/banners/announcements/leaderboard
GRANT SELECT ON public.games, public.banners, public.announcements, public.leaderboard TO anon;

-- Ensure future tables/sequences also inherit service_role access
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;
