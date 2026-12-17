-- ESPORTS ARENA: Ludo Multiplayer Schema
-- Purely skill-based esports & tournament competition (no real-money betting/gambling).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Arena Player Profiles (links to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL CHECK (char_length(username) BETWEEN 3 AND 24),
  display_name TEXT NOT NULL,
  avatar_color TEXT NOT NULL DEFAULT '#3B82F6',
  elo_rating INTEGER NOT NULL DEFAULT 1000,
  trophies INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Private & Public Ludo Rooms
CREATE TABLE IF NOT EXISTS public.ludo_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code TEXT UNIQUE NOT NULL CHECK (char_length(room_code) = 6),
  title TEXT NOT NULL DEFAULT 'Ludo Arena Room',
  host_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('2p', '4p')),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'public')),
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'playing', 'finished', 'cancelled')),
  max_players INTEGER NOT NULL CHECK (max_players IN (2, 4)),
  match_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.ludo_room_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.ludo_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seat_index INTEGER NOT NULL CHECK (seat_index BETWEEN 0 AND 3),
  color TEXT NOT NULL CHECK (color IN ('red', 'green', 'yellow', 'blue')),
  is_ready BOOLEAN NOT NULL DEFAULT false,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (room_id, user_id),
  UNIQUE (room_id, seat_index),
  UNIQUE (room_id, color)
);

-- 3. Tournaments & Bracket Integration
CREATE TABLE IF NOT EXISTS public.ludo_tournaments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  mode TEXT NOT NULL DEFAULT '2p' CHECK (mode IN ('2p', '4p')),
  max_participants INTEGER NOT NULL CHECK (max_participants IN (4, 8, 16)),
  status TEXT NOT NULL DEFAULT 'registration' CHECK (status IN ('registration', 'in_progress', 'completed')),
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  winner_id UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.ludo_tournament_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.ludo_tournaments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seed INTEGER NOT NULL,
  eliminated BOOLEAN NOT NULL DEFAULT false,
  placement INTEGER,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tournament_id, user_id),
  UNIQUE (tournament_id, seed)
);

CREATE TABLE IF NOT EXISTS public.ludo_tournament_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.ludo_tournaments(id) ON DELETE CASCADE,
  round_number INTEGER NOT NULL CHECK (round_number >= 1),
  match_slot INTEGER NOT NULL CHECK (match_slot >= 1),
  player_ids UUID[] NOT NULL DEFAULT '{}',
  ludo_match_id UUID,
  winner_id UUID REFERENCES public.profiles(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ready', 'active', 'completed')),
  next_tournament_match_id UUID REFERENCES public.ludo_tournament_matches(id),
  UNIQUE (tournament_id, round_number, match_slot)
);

-- 4. Server-Authoritative Ludo Matches & Tokens
CREATE TABLE IF NOT EXISTS public.ludo_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES public.ludo_rooms(id) ON DELETE SET NULL,
  tournament_match_id UUID REFERENCES public.ludo_tournament_matches(id) ON DELETE SET NULL,
  mode TEXT NOT NULL CHECK (mode IN ('2p', '4p')),
  match_type TEXT NOT NULL DEFAULT 'room' CHECK (match_type IN ('room', 'matchmaking', 'tournament')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'finished', 'abandoned')),
  current_turn_user_id UUID REFERENCES public.profiles(id),
  turn_phase TEXT NOT NULL DEFAULT 'roll' CHECK (turn_phase IN ('roll', 'move', 'finished')),
  turn_number INTEGER NOT NULL DEFAULT 1,
  consecutive_sixes INTEGER NOT NULL DEFAULT 0,
  last_dice_value INTEGER CHECK (last_dice_value BETWEEN 1 AND 6),
  turn_deadline_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '25 seconds'),
  winner_id UUID REFERENCES public.profiles(id),
  standings JSONB,
  state_version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.ludo_match_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.ludo_matches(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seat_index INTEGER NOT NULL CHECK (seat_index BETWEEN 0 AND 3),
  color TEXT NOT NULL CHECK (color IN ('red', 'green', 'yellow', 'blue')),
  connected BOOLEAN NOT NULL DEFAULT true,
  forfeited BOOLEAN NOT NULL DEFAULT false,
  missed_turns INTEGER NOT NULL DEFAULT 0,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (match_id, user_id),
  UNIQUE (match_id, seat_index),
  UNIQUE (match_id, color)
);

CREATE TABLE IF NOT EXISTS public.ludo_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.ludo_matches(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  color TEXT NOT NULL CHECK (color IN ('red', 'green', 'yellow', 'blue')),
  token_index INTEGER NOT NULL CHECK (token_index BETWEEN 0 AND 3),
  progress INTEGER NOT NULL DEFAULT -1 CHECK (progress BETWEEN -1 AND 56),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (match_id, user_id, token_index)
);

CREATE TABLE IF NOT EXISTS public.ludo_match_moves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.ludo_matches(id) ON DELETE CASCADE,
  turn_number INTEGER NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL CHECK (action_type IN ('roll', 'move', 'no_moves', 'three_sixes', 'timeout_skip', 'forfeit')),
  dice_value INTEGER,
  token_index INTEGER,
  from_progress INTEGER,
  to_progress INTEGER,
  captured_tokens JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Online Matchmaking Queue
CREATE TABLE IF NOT EXISTS public.ludo_matchmaking_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('2p', '4p')),
  elo_rating INTEGER NOT NULL DEFAULT 1000,
  status TEXT NOT NULL DEFAULT 'searching' CHECK (status IN ('searching', 'matched', 'cancelled')),
  matched_match_id UUID REFERENCES public.ludo_matches(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Player Ludo Statistics & Match History
CREATE TABLE IF NOT EXISTS public.ludo_player_stats (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  matches_played INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  tokens_captured INTEGER NOT NULL DEFAULT 0,
  tokens_homed INTEGER NOT NULL DEFAULT 0,
  sixes_rolled INTEGER NOT NULL DEFAULT 0,
  elo_rating INTEGER NOT NULL DEFAULT 1000,
  win_streak INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ludo_rooms_status ON public.ludo_rooms(status, visibility);
CREATE INDEX IF NOT EXISTS idx_ludo_matches_status ON public.ludo_matches(status, current_turn_user_id);
CREATE INDEX IF NOT EXISTS idx_ludo_tokens_match ON public.ludo_tokens(match_id);
CREATE INDEX IF NOT EXISTS idx_ludo_moves_match ON public.ludo_match_moves(match_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ludo_queue_mode_status ON public.ludo_matchmaking_queue(mode, status, created_at);
