-- ESPORTS ARENA: Production State Persistence Table for Cloud Hosting (Render / Railway)
-- Ensures tournaments, users, rooms, results, and Ludo matches survive container restarts/redeploys.

CREATE TABLE IF NOT EXISTS public.arena_app_state (
  id TEXT PRIMARY KEY DEFAULT 'main',
  state_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.arena_app_state ENABLE ROW LEVEL SECURITY;

-- Locked down: ONLY backend service_role can read/write application state snapshots
GRANT ALL PRIVILEGES ON public.arena_app_state TO service_role;
REVOKE ALL ON public.arena_app_state FROM anon, authenticated;
