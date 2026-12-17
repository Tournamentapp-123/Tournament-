-- ESPORTS ARENA: Multi-Game Platform Schema (Free Fire + BGMI + Ludo)
-- Strictly skill-based virtual points only (non-redeemable, no real-money betting/deposits/withdrawals).

-- 1. Upgrade profiles with role & status
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'player' CHECK (role IN ('player', 'admin')),
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT false;

-- 2. Games Catalog (free-fire, bgmi, ludo)
CREATE TABLE IF NOT EXISTS public.games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL CHECK (slug IN ('free-fire', 'bgmi', 'ludo')),
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  supported_formats JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Common Tournament System across Free Fire, BGMI, and Ludo
CREATE TABLE IF NOT EXISTS public.tournaments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  game_slug TEXT NOT NULL CHECK (game_slug IN ('free-fire', 'bgmi', 'ludo')),
  name TEXT NOT NULL,
  tournament_image TEXT NOT NULL DEFAULT '',
  match_format TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  start_date DATE NOT NULL,
  start_time TEXT NOT NULL,
  registration_deadline TIMESTAMPTZ NOT NULL,
  max_participants INTEGER NOT NULL CHECK (max_participants >= 2),
  current_participants INTEGER NOT NULL DEFAULT 0,
  rules TEXT NOT NULL DEFAULT '',
  scoring_rules JSONB NOT NULL DEFAULT '{"pointsPerKill": 10, "placementPoints": {"1": 100, "2": 75, "3": 55, "4": 40, "5": 30}}'::jsonb,
  reward_points INTEGER NOT NULL DEFAULT 100,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'published', 'registration_open', 'registration_closed', 'upcoming', 'ongoing', 'completed', 'cancelled')
  ),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Teams & Team Members (Solo/Duo/Squad management)
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  game_slug TEXT NOT NULL CHECK (game_slug IN ('free-fire', 'bgmi', 'ludo')),
  team_name TEXT NOT NULL,
  captain_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invite_code TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tournament_id, team_name)
);

CREATE TABLE IF NOT EXISTS public.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  in_game_name TEXT NOT NULL,
  in_game_id TEXT NOT NULL,
  member_role TEXT NOT NULL DEFAULT 'member' CHECK (member_role IN ('captain', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (team_id, in_game_id)
);

-- 5. Tournament Registrations (Unique per tournament+user)
CREATE TABLE IF NOT EXISTS public.tournament_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  game_slug TEXT NOT NULL CHECK (game_slug IN ('free-fire', 'bgmi', 'ludo')),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  in_game_name TEXT NOT NULL DEFAULT '',
  in_game_id TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'checked_in', 'disqualified', 'cancelled')),
  registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tournament_id, user_id)
);

-- 6. Match Rooms (Protected Room ID & Password until release_at)
CREATE TABLE IF NOT EXISTS public.match_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  game_slug TEXT NOT NULL CHECK (game_slug IN ('free-fire', 'bgmi', 'ludo')),
  room_name TEXT NOT NULL,
  room_code_id TEXT NOT NULL,
  room_password TEXT NOT NULL,
  map_name TEXT NOT NULL DEFAULT 'Bermuda',
  release_at TIMESTAMPTZ NOT NULL,
  is_released BOOLEAN NOT NULL DEFAULT false,
  assigned_user_ids UUID[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'released', 'live', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Common Matches Table
CREATE TABLE IF NOT EXISTS public.matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID REFERENCES public.tournaments(id) ON DELETE CASCADE,
  game_slug TEXT NOT NULL CHECK (game_slug IN ('free-fire', 'bgmi', 'ludo')),
  match_room_id UUID REFERENCES public.match_rooms(id) ON DELETE SET NULL,
  ludo_match_id UUID REFERENCES public.ludo_matches(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  match_format TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'ongoing', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Match Results (Placement, Kills, Points, Admin Verification)
CREATE TABLE IF NOT EXISTS public.match_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  game_slug TEXT NOT NULL CHECK (game_slug IN ('free-fire', 'bgmi', 'ludo')),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  placement INTEGER NOT NULL CHECK (placement >= 1),
  kills INTEGER NOT NULL DEFAULT 0 CHECK (kills >= 0),
  placement_points INTEGER NOT NULL DEFAULT 0,
  kill_points INTEGER NOT NULL DEFAULT 0,
  total_points INTEGER NOT NULL DEFAULT 0,
  verified BOOLEAN NOT NULL DEFAULT false,
  verified_by UUID REFERENCES public.profiles(id),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verified_at TIMESTAMPTZ,
  UNIQUE (match_id, user_id)
);

-- 9. Common Leaderboard (Overall, Free Fire, BGMI, Ludo)
CREATE TABLE IF NOT EXISTS public.leaderboard (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  game_slug TEXT NOT NULL CHECK (game_slug IN ('overall', 'free-fire', 'bgmi', 'ludo')),
  matches_played INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  total_kills INTEGER NOT NULL DEFAULT 0,
  total_points INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, game_slug)
);

-- 10. Notifications, Banners & Announcements
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  game_slug TEXT,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_slug TEXT,
  badge TEXT NOT NULL DEFAULT 'FREE TO PLAY',
  title TEXT NOT NULL,
  highlight TEXT NOT NULL DEFAULT '',
  subtitle TEXT NOT NULL DEFAULT '',
  cta_label TEXT NOT NULL DEFAULT 'Explore',
  cta_route TEXT NOT NULL DEFAULT '/',
  gradient TEXT NOT NULL DEFAULT 'from-slate-900 via-blue-950 to-indigo-900',
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_slug TEXT,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 11. Virtual Wallets & Non-Redeemable Skill Point Transactions
CREATE TABLE IF NOT EXISTS public.virtual_wallets (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  balance INTEGER NOT NULL DEFAULT 200 CHECK (balance >= 0),
  total_earned INTEGER NOT NULL DEFAULT 200 CHECK (total_earned >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  tx_type TEXT NOT NULL CHECK (tx_type IN ('daily_bonus', 'match_reward', 'tournament_reward', 'admin_grant')),
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 12. Admin Audit Logs
CREATE TABLE IF NOT EXISTS public.admin_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 13. Extended Ludo Tables for Schema Completeness
CREATE TABLE IF NOT EXISTS public.ludo_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES public.ludo_rooms(id) ON DELETE CASCADE,
  match_id UUID REFERENCES public.ludo_matches(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seat_index INTEGER NOT NULL CHECK (seat_index BETWEEN 0 AND 3),
  color TEXT NOT NULL CHECK (color IN ('red', 'green', 'yellow', 'blue')),
  connected BOOLEAN NOT NULL DEFAULT true,
  forfeited BOOLEAN NOT NULL DEFAULT false,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ludo_game_states (
  match_id UUID PRIMARY KEY REFERENCES public.ludo_matches(id) ON DELETE CASCADE,
  state_json JSONB NOT NULL,
  state_version BIGINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ludo_moves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.ludo_matches(id) ON DELETE CASCADE,
  turn_number INTEGER NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  dice_value INTEGER NOT NULL,
  token_index INTEGER,
  from_progress INTEGER,
  to_progress INTEGER,
  captured_tokens JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ludo_turns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.ludo_matches(id) ON DELETE CASCADE,
  turn_number INTEGER NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  dice_value INTEGER,
  phase TEXT NOT NULL CHECK (phase IN ('roll', 'move', 'finished')),
  deadline_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ludo_tournament_brackets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  round_number INTEGER NOT NULL,
  match_slot INTEGER NOT NULL,
  player_ids UUID[] NOT NULL DEFAULT '{}',
  ludo_match_id UUID REFERENCES public.ludo_matches(id) ON DELETE SET NULL,
  winner_id UUID REFERENCES public.profiles(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ready', 'active', 'completed')),
  next_bracket_id UUID REFERENCES public.ludo_tournament_brackets(id),
  UNIQUE (tournament_id, round_number, match_slot)
);

-- Server-Side Validation Trigger: Prevent duplicate, late, or over-capacity registrations
CREATE OR REPLACE FUNCTION public.validate_tournament_registration()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_trn public.tournaments%ROWTYPE;
BEGIN
  SELECT * INTO v_trn FROM public.tournaments WHERE id = NEW.tournament_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tournament not found';
  END IF;
  IF v_trn.status <> 'registration_open' THEN
    RAISE EXCEPTION 'Registration is not open for this tournament';
  END IF;
  IF now() > v_trn.registration_deadline THEN
    RAISE EXCEPTION 'Registration deadline has passed';
  END IF;
  IF v_trn.current_participants >= v_trn.max_participants THEN
    RAISE EXCEPTION 'Tournament participant limit reached';
  END IF;

  UPDATE public.tournaments
  SET current_participants = current_participants + 1, updated_at = now()
  WHERE id = NEW.tournament_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_tournament_registration ON public.tournament_registrations;
CREATE TRIGGER trg_validate_tournament_registration
  BEFORE INSERT ON public.tournament_registrations
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_tournament_registration();

-- RLS Policies
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboard ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.virtual_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Games public read" ON public.games FOR SELECT TO authenticated USING (true);
CREATE POLICY "Tournaments non-draft read" ON public.tournaments FOR SELECT TO authenticated
  USING (status <> 'draft' OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));
CREATE POLICY "Own or admin registrations read" ON public.tournament_registrations FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));
CREATE POLICY "Match rooms authorized & released read" ON public.match_rooms FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
    OR (
      (is_released = true OR now() >= release_at)
      AND (
        auth.uid() = ANY(assigned_user_ids)
        OR EXISTS (SELECT 1 FROM public.tournament_registrations r WHERE r.tournament_id = match_rooms.tournament_id AND r.user_id = auth.uid())
      )
    )
  );
CREATE POLICY "Leaderboard public read" ON public.leaderboard FOR SELECT TO authenticated USING (true);
CREATE POLICY "Banners public read" ON public.banners FOR SELECT TO authenticated USING (is_active = true);
CREATE POLICY "Announcements public read" ON public.announcements FOR SELECT TO authenticated USING (is_active = true);
CREATE POLICY "Own wallet read" ON public.virtual_wallets FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own wallet tx read" ON public.wallet_transactions FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own or global notifications read" ON public.notifications FOR SELECT TO authenticated
  USING (user_id IS NULL OR user_id = auth.uid());
CREATE POLICY "Admin logs admin only" ON public.admin_logs FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

CREATE INDEX IF NOT EXISTS idx_tournaments_game_status ON public.tournaments(game_slug, status);
CREATE INDEX IF NOT EXISTS idx_registrations_user ON public.tournament_registrations(user_id, game_slug);
CREATE INDEX IF NOT EXISTS idx_match_results_tournament ON public.match_results(tournament_id, verified);
CREATE INDEX IF NOT EXISTS idx_leaderboard_game_points ON public.leaderboard(game_slug, total_points DESC);

-- Seed 3 Core Games
INSERT INTO public.games (slug, name, tagline, supported_formats)
VALUES
  ('free-fire', 'FREE FIRE', 'Battle Royale & Clash Squad Tournaments', '["Full Map Solo","Full Map Duo","Full Map Squad","Clash Squad","Lone Wolf","Free Match"]'::jsonb),
  ('bgmi', 'BGMI', 'Battlegrounds Mobile India Competitive Scrims & Cups', '["Solo","Duo","Squad","TDM","Custom Room"]'::jsonb),
  ('ludo', 'LUDO', 'Real-Time Online Multiplayer & Knockout/League Cups', '["1v1","4 Players","Private Room","Random Matchmaking","Ludo Knockout Tournament","Ludo League Tournament"]'::jsonb)
ON CONFLICT (slug) DO NOTHING;
