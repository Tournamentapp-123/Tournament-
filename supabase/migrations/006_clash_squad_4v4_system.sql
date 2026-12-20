-- ESPORTS ARENA: Free Fire Clash Squad 4v4 (12 Teams -> 15 Matches) Schema & RLS Migration
-- Integrates cleanly with existing multi-game tables in 001..005 without altering BGMI or Ludo behavior.

-- 1. Extend tournaments with Clash Squad 4v4 configuration & progression lock columns
ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS entry_fee_inr INTEGER NOT NULL DEFAULT 0 CHECK (entry_fee_inr >= 0),
  ADD COLUMN IF NOT EXISTS first_prize_inr INTEGER NOT NULL DEFAULT 0 CHECK (first_prize_inr >= 0),
  ADD COLUMN IF NOT EXISTS second_prize_inr INTEGER NOT NULL DEFAULT 0 CHECK (second_prize_inr >= 0),
  ADD COLUMN IF NOT EXISTS team_limit INTEGER NOT NULL DEFAULT 12 CHECK (team_limit >= 2),
  ADD COLUMN IF NOT EXISTS players_per_team INTEGER NOT NULL DEFAULT 4 CHECK (players_per_team >= 1),
  ADD COLUMN IF NOT EXISTS total_league_matches INTEGER NOT NULL DEFAULT 12 CHECK (total_league_matches >= 2),
  ADD COLUMN IF NOT EXISTS stage_format TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS whatsapp_group_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS tie_break_rule TEXT NOT NULL DEFAULT 'head_to_head',
  ADD COLUMN IF NOT EXISTS league_frozen BOOLEAN NOT NULL DEFAULT false;

-- 2. Extend teams & team_members for Clash Squad 4v4 logos, captain contact, slots & approval
ALTER TABLE public.teams
  ADD COLUMN IF NOT EXISTS logo_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS captain_contact TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS slot_number INTEGER,
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'pending_payment', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS is_qualified BOOLEAN NOT NULL DEFAULT false;

-- Enforce unique non-null slot numbers per tournament
CREATE UNIQUE INDEX IF NOT EXISTS idx_teams_tournament_slot
  ON public.teams(tournament_id, slot_number)
  WHERE slot_number IS NOT NULL;

-- Prevent duplicate Free Fire UIDs across the entire tournament (even across different teams)
ALTER TABLE public.team_members
  ADD COLUMN IF NOT EXISTS tournament_id UUID REFERENCES public.tournaments(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_team_members_unique_uid_per_tournament
  ON public.team_members(tournament_id, lower(in_game_id))
  WHERE tournament_id IS NOT NULL;

-- 3. Extend match_rooms with instructions for private match access
ALTER TABLE public.match_rooms
  ADD COLUMN IF NOT EXISTS instructions TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS team_a_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS team_b_id UUID REFERENCES public.teams(id) ON DELETE SET NULL;

-- 4. Clash Squad 4v4 Tournament Matches (Matches 1..15 across 5 stages)
CREATE TABLE IF NOT EXISTS public.ff_cs_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  match_number INTEGER NOT NULL CHECK (match_number >= 1),
  stage TEXT NOT NULL CHECK (stage IN ('round_1', 'round_2', 'qualifier_1', 'qualifier_2', 'grand_final')),
  stage_label TEXT NOT NULL DEFAULT '',
  team_a_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  team_b_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  winner_team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  loser_team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  match_room_id UUID REFERENCES public.match_rooms(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  UNIQUE (tournament_id, match_number)
);

CREATE INDEX IF NOT EXISTS idx_ff_cs_matches_tournament_stage
  ON public.ff_cs_matches(tournament_id, stage, match_number);

-- 5. Clash Squad 4v4 Automatic League Point Table (League Round 1 + Round 2 ONLY)
CREATE TABLE IF NOT EXISTS public.ff_cs_standings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  played INTEGER NOT NULL DEFAULT 0 CHECK (played >= 0 AND played <= 2),
  wins INTEGER NOT NULL DEFAULT 0 CHECK (wins >= 0 AND wins <= 2),
  losses INTEGER NOT NULL DEFAULT 0 CHECK (losses >= 0 AND losses <= 2),
  points INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0 AND points <= 200),
  rank INTEGER,
  is_qualified BOOLEAN NOT NULL DEFAULT false,
  frozen BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tournament_id, team_id)
);

CREATE INDEX IF NOT EXISTS idx_ff_cs_standings_rank
  ON public.ff_cs_standings(tournament_id, points DESC, wins DESC);

-- 6. Permanent Grand Final Champion & Runner-Up Results
CREATE TABLE IF NOT EXISTS public.ff_cs_final_results (
  tournament_id UUID PRIMARY KEY REFERENCES public.tournaments(id) ON DELETE CASCADE,
  champion_team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  runner_up_team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  champion_prize_inr INTEGER NOT NULL DEFAULT 2500,
  runner_up_prize_inr INTEGER NOT NULL DEFAULT 1500,
  announced_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  announced_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Row Level Security & Access Control
ALTER TABLE public.ff_cs_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ff_cs_standings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ff_cs_final_results ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read ff_cs_matches" ON public.ff_cs_matches;
CREATE POLICY "Public read ff_cs_matches"
  ON public.ff_cs_matches FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage ff_cs_matches" ON public.ff_cs_matches;
CREATE POLICY "Admins manage ff_cs_matches"
  ON public.ff_cs_matches FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "Public read ff_cs_standings" ON public.ff_cs_standings;
CREATE POLICY "Public read ff_cs_standings"
  ON public.ff_cs_standings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage ff_cs_standings" ON public.ff_cs_standings;
CREATE POLICY "Admins manage ff_cs_standings"
  ON public.ff_cs_standings FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "Public read ff_cs_final_results" ON public.ff_cs_final_results;
CREATE POLICY "Public read ff_cs_final_results"
  ON public.ff_cs_final_results FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage ff_cs_final_results" ON public.ff_cs_final_results;
CREATE POLICY "Admins manage ff_cs_final_results"
  ON public.ff_cs_final_results FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

-- Team-based private Room Credential Access Policy (strictly 2 participating teams or Admin)
DROP POLICY IF EXISTS "Participating teams read released match_rooms" ON public.match_rooms;
CREATE POLICY "Participating teams read released match_rooms"
  ON public.match_rooms FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
    OR (
      is_released = true
      AND (
        auth.uid() = ANY (assigned_user_ids)
        OR EXISTS (
          SELECT 1 FROM public.teams t
          JOIN public.team_members tm ON tm.team_id = t.id
          WHERE t.id IN (match_rooms.team_a_id, match_rooms.team_b_id)
            AND (t.captain_id = auth.uid() OR tm.user_id = auth.uid())
            AND t.approval_status = 'approved'
        )
      )
    )
  );

-- Grants
GRANT SELECT ON public.ff_cs_matches, public.ff_cs_standings, public.ff_cs_final_results TO anon, authenticated;
GRANT ALL PRIVILEGES ON public.ff_cs_matches, public.ff_cs_standings, public.ff_cs_final_results TO service_role;

-- Enable Supabase Realtime for live leaderboard & match progression updates
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'ff_cs_matches'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.ff_cs_matches;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'ff_cs_standings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.ff_cs_standings;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'ff_cs_final_results'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.ff_cs_final_results;
  END IF;
END $$;
