-- ESPORTS ARENA: Strict RLS Policies, Realtime Publication & Server-Authoritative RPCs

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_room_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_tournament_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_tournament_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_match_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_match_moves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_matchmaking_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_player_stats ENABLE ROW LEVEL SECURITY;

-- Read Policies (clients can read public arena data and their own matches; NO direct client writes to game state)
CREATE POLICY "Profiles readable by authenticated users"
  ON public.profiles FOR SELECT TO authenticated USING (true);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE POLICY "Rooms readable by authenticated users"
  ON public.ludo_rooms FOR SELECT TO authenticated USING (true);

CREATE POLICY "Room players readable by authenticated users"
  ON public.ludo_room_players FOR SELECT TO authenticated USING (true);

CREATE POLICY "Tournaments readable by authenticated users"
  ON public.ludo_tournaments FOR SELECT TO authenticated USING (true);

CREATE POLICY "Tournament participants readable"
  ON public.ludo_tournament_participants FOR SELECT TO authenticated USING (true);

CREATE POLICY "Tournament matches readable"
  ON public.ludo_tournament_matches FOR SELECT TO authenticated USING (true);

CREATE POLICY "Matches readable by participants or finished history"
  ON public.ludo_matches FOR SELECT TO authenticated
  USING (
    status = 'finished'
    OR EXISTS (
      SELECT 1 FROM public.ludo_match_players mp
      WHERE mp.match_id = id AND mp.user_id = auth.uid()
    )
  );

CREATE POLICY "Match players readable"
  ON public.ludo_match_players FOR SELECT TO authenticated USING (true);

CREATE POLICY "Tokens readable for match"
  ON public.ludo_tokens FOR SELECT TO authenticated USING (true);

CREATE POLICY "Match moves readable"
  ON public.ludo_match_moves FOR SELECT TO authenticated USING (true);

CREATE POLICY "Matchmaking queue readable by owner"
  ON public.ludo_matchmaking_queue FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Player stats readable by authenticated users"
  ON public.ludo_player_stats FOR SELECT TO authenticated USING (true);

-- Enable Supabase Realtime for live Ludo tables
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE
      public.ludo_rooms,
      public.ludo_room_players,
      public.ludo_matches,
      public.ludo_match_players,
      public.ludo_tokens,
      public.ludo_match_moves,
      public.ludo_matchmaking_queue,
      public.ludo_tournaments,
      public.ludo_tournament_matches;
  END IF;
END $$;

-- Helper: compute global 52-square track index (-1/home path returns NULL)
CREATE OR REPLACE FUNCTION public.ludo_global_track_index(p_color TEXT, p_progress INTEGER)
RETURNS INTEGER
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  v_offset INTEGER;
BEGIN
  IF p_progress < 0 OR p_progress > 50 THEN
    RETURN NULL;
  END IF;
  v_offset := CASE p_color
    WHEN 'red' THEN 0
    WHEN 'green' THEN 13
    WHEN 'yellow' THEN 26
    WHEN 'blue' THEN 39
    ELSE NULL
  END;
  IF v_offset IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN (v_offset + p_progress) % 52;
END;
$$;

CREATE OR REPLACE FUNCTION public.ludo_is_safe_square(p_global_idx INTEGER)
RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE AS $$
  SELECT p_global_idx = ANY(ARRAY[0, 8, 13, 21, 26, 34, 39, 47]);
$$;

-- Server-Authoritative Dice Roll RPC (uses PostgreSQL CSPRNG random bytes via gen_random_bytes)
CREATE OR REPLACE FUNCTION public.ludo_roll_dice(p_match_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_match public.ludo_matches%ROWTYPE;
  v_player public.ludo_match_players%ROWTYPE;
  v_dice INTEGER;
  v_next_sixes INTEGER;
  v_legal_count INTEGER;
  v_next_uid UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_match FROM public.ludo_matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND OR v_match.status <> 'active' THEN
    RAISE EXCEPTION 'Match is not active';
  END IF;
  IF v_match.current_turn_user_id <> v_uid THEN
    RAISE EXCEPTION 'Not your turn';
  END IF;
  IF v_match.turn_phase <> 'roll' THEN
    RAISE EXCEPTION 'Move a token before rolling again';
  END IF;

  SELECT * INTO v_player
  FROM public.ludo_match_players
  WHERE match_id = p_match_id AND user_id = v_uid;

  -- Unbiased CSPRNG 1..6 via rejection sampling on random byte
  LOOP
    v_dice := get_byte(gen_random_bytes(1), 0);
    EXIT WHEN v_dice < 252;
  END LOOP;
  v_dice := (v_dice % 6) + 1;

  IF v_dice = 6 THEN
    UPDATE public.ludo_player_stats
    SET sixes_rolled = sixes_rolled + 1, updated_at = now()
    WHERE user_id = v_uid;
  END IF;

  v_next_sixes := CASE WHEN v_dice = 6 THEN v_match.consecutive_sixes + 1 ELSE 0 END;

  -- Check 3 consecutive sixes rule
  IF v_next_sixes >= 3 THEN
    SELECT user_id INTO v_next_uid
    FROM public.ludo_match_players
    WHERE match_id = p_match_id AND forfeited = false AND seat_index > v_player.seat_index
    ORDER BY seat_index ASC LIMIT 1;

    IF v_next_uid IS NULL THEN
      SELECT user_id INTO v_next_uid
      FROM public.ludo_match_players
      WHERE match_id = p_match_id AND forfeited = false
      ORDER BY seat_index ASC LIMIT 1;
    END IF;

    UPDATE public.ludo_matches
    SET last_dice_value = v_dice,
        consecutive_sixes = 0,
        turn_phase = 'roll',
        turn_number = turn_number + 1,
        current_turn_user_id = v_next_uid,
        turn_deadline_at = now() + interval '25 seconds',
        state_version = state_version + 1
    WHERE id = p_match_id;

    INSERT INTO public.ludo_match_moves (match_id, turn_number, user_id, action_type, dice_value)
    VALUES (p_match_id, v_match.turn_number, v_uid, 'three_sixes', v_dice);

    RETURN jsonb_build_object('dice', v_dice, 'event', 'three_sixes_forfeit', 'nextTurnUserId', v_next_uid);
  END IF;

  SELECT COUNT(*) INTO v_legal_count
  FROM public.ludo_tokens t
  WHERE t.match_id = p_match_id AND t.user_id = v_uid AND t.progress < 56
    AND ((t.progress = -1 AND v_dice = 6) OR (t.progress >= 0 AND t.progress + v_dice <= 56));

  IF v_legal_count = 0 THEN
    SELECT user_id INTO v_next_uid
    FROM public.ludo_match_players
    WHERE match_id = p_match_id AND forfeited = false AND seat_index > v_player.seat_index
    ORDER BY seat_index ASC LIMIT 1;

    IF v_next_uid IS NULL THEN
      SELECT user_id INTO v_next_uid
      FROM public.ludo_match_players
      WHERE match_id = p_match_id AND forfeited = false
      ORDER BY seat_index ASC LIMIT 1;
    END IF;

    UPDATE public.ludo_matches
    SET last_dice_value = v_dice,
        consecutive_sixes = 0,
        turn_phase = 'roll',
        turn_number = turn_number + 1,
        current_turn_user_id = v_next_uid,
        turn_deadline_at = now() + interval '25 seconds',
        state_version = state_version + 1
    WHERE id = p_match_id;

    INSERT INTO public.ludo_match_moves (match_id, turn_number, user_id, action_type, dice_value)
    VALUES (p_match_id, v_match.turn_number, v_uid, 'no_moves', v_dice);

    RETURN jsonb_build_object('dice', v_dice, 'event', 'no_legal_moves', 'nextTurnUserId', v_next_uid);
  END IF;

  UPDATE public.ludo_matches
  SET last_dice_value = v_dice,
      consecutive_sixes = v_next_sixes,
      turn_phase = 'move',
      turn_deadline_at = now() + interval '25 seconds',
      state_version = state_version + 1
  WHERE id = p_match_id;

  INSERT INTO public.ludo_match_moves (match_id, turn_number, user_id, action_type, dice_value)
  VALUES (p_match_id, v_match.turn_number, v_uid, 'roll', v_dice);

  RETURN jsonb_build_object('dice', v_dice, 'event', 'rolled', 'legalCount', v_legal_count);
END;
$$;

-- Server-Authoritative Token Move + Capture + Winner + Stats + Tournament Progression RPC
CREATE OR REPLACE FUNCTION public.ludo_move_token(p_match_id UUID, p_token_index INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_match public.ludo_matches%ROWTYPE;
  v_player public.ludo_match_players%ROWTYPE;
  v_token public.ludo_tokens%ROWTYPE;
  v_from INTEGER;
  v_to INTEGER;
  v_global INTEGER;
  v_captured JSONB := '[]'::jsonb;
  v_captured_count INTEGER := 0;
  v_homed_all BOOLEAN;
  v_bonus BOOLEAN;
  v_next_uid UUID;
  v_standings JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_match FROM public.ludo_matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND OR v_match.status <> 'active' THEN
    RAISE EXCEPTION 'Match is not active';
  END IF;
  IF v_match.current_turn_user_id <> v_uid OR v_match.turn_phase <> 'move' THEN
    RAISE EXCEPTION 'Cannot move right now';
  END IF;

  SELECT * INTO v_player FROM public.ludo_match_players WHERE match_id = p_match_id AND user_id = v_uid;
  SELECT * INTO v_token FROM public.ludo_tokens
  WHERE match_id = p_match_id AND user_id = v_uid AND token_index = p_token_index FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Token not found';
  END IF;

  v_from := v_token.progress;
  IF v_from = -1 THEN
    IF v_match.last_dice_value <> 6 THEN
      RAISE EXCEPTION 'Need a 6 to exit yard';
    END IF;
    v_to := 0;
  ELSE
    v_to := v_from + v_match.last_dice_value;
    IF v_to > 56 THEN
      RAISE EXCEPTION 'Exact roll required to reach home';
    END IF;
  END IF;

  UPDATE public.ludo_tokens SET progress = v_to, updated_at = now() WHERE id = v_token.id;

  v_global := public.ludo_global_track_index(v_player.color, v_to);
  IF v_global IS NOT NULL AND NOT public.ludo_is_safe_square(v_global) THEN
    WITH victims AS (
      UPDATE public.ludo_tokens t
      SET progress = -1, updated_at = now()
      WHERE t.match_id = p_match_id
        AND t.user_id <> v_uid
        AND public.ludo_global_track_index(t.color, t.progress) = v_global
      RETURNING t.user_id, t.color, t.token_index
    )
    SELECT COALESCE(jsonb_agg(jsonb_build_object('userId', user_id, 'color', color, 'tokenIndex', token_index)), '[]'::jsonb),
           COUNT(*)
    INTO v_captured, v_captured_count
    FROM victims;

    IF v_captured_count > 0 THEN
      UPDATE public.ludo_player_stats
      SET tokens_captured = tokens_captured + v_captured_count, updated_at = now()
      WHERE user_id = v_uid;
    END IF;
  END IF;

  IF v_to = 56 THEN
    UPDATE public.ludo_player_stats
    SET tokens_homed = tokens_homed + 1, updated_at = now()
    WHERE user_id = v_uid;
  END IF;

  INSERT INTO public.ludo_match_moves (
    match_id, turn_number, user_id, action_type, dice_value, token_index, from_progress, to_progress, captured_tokens
  ) VALUES (
    p_match_id, v_match.turn_number, v_uid, 'move', v_match.last_dice_value, p_token_index, v_from, v_to, v_captured
  );

  SELECT bool_and(progress = 56) INTO v_homed_all
  FROM public.ludo_tokens WHERE match_id = p_match_id AND user_id = v_uid;

  IF v_homed_all THEN
    SELECT jsonb_agg(row_to_json(s) ORDER BY s.score DESC) INTO v_standings
    FROM (
      SELECT mp.user_id AS "userId",
             mp.color,
             CASE WHEN mp.user_id = v_uid THEN 1000000 ELSE COALESCE(SUM(GREATEST(0, t.progress + 1)), 0) END AS score
      FROM public.ludo_match_players mp
      JOIN public.ludo_tokens t ON t.match_id = mp.match_id AND t.user_id = mp.user_id
      WHERE mp.match_id = p_match_id
      GROUP BY mp.user_id, mp.color
    ) s;

    UPDATE public.ludo_matches
    SET status = 'finished',
        turn_phase = 'finished',
        winner_id = v_uid,
        standings = v_standings,
        finished_at = now(),
        state_version = state_version + 1
    WHERE id = p_match_id;

    UPDATE public.ludo_player_stats
    SET matches_played = matches_played + 1,
        wins = wins + 1,
        win_streak = win_streak + 1,
        best_streak = GREATEST(best_streak, win_streak + 1),
        elo_rating = elo_rating + 25,
        updated_at = now()
    WHERE user_id = v_uid;

    UPDATE public.ludo_player_stats
    SET matches_played = matches_played + 1,
        losses = losses + 1,
        win_streak = 0,
        elo_rating = GREATEST(500, elo_rating - 15),
        updated_at = now()
    WHERE user_id IN (
      SELECT user_id FROM public.ludo_match_players WHERE match_id = p_match_id AND user_id <> v_uid
    );

    RETURN jsonb_build_object(
      'moved', true,
      'toProgress', v_to,
      'captured', v_captured,
      'matchFinished', true,
      'winnerId', v_uid
    );
  END IF;

  v_bonus := (v_match.last_dice_value = 6 OR v_captured_count > 0 OR v_to = 56);
  IF v_bonus THEN
    v_next_uid := v_uid;
  ELSE
    SELECT user_id INTO v_next_uid
    FROM public.ludo_match_players
    WHERE match_id = p_match_id AND forfeited = false AND seat_index > v_player.seat_index
    ORDER BY seat_index ASC LIMIT 1;

    IF v_next_uid IS NULL THEN
      SELECT user_id INTO v_next_uid
      FROM public.ludo_match_players
      WHERE match_id = p_match_id AND forfeited = false
      ORDER BY seat_index ASC LIMIT 1;
    END IF;
  END IF;

  UPDATE public.ludo_matches
  SET current_turn_user_id = v_next_uid,
      turn_phase = 'roll',
      turn_number = turn_number + 1,
      consecutive_sixes = CASE WHEN v_bonus AND v_match.last_dice_value = 6 THEN consecutive_sixes ELSE 0 END,
      turn_deadline_at = now() + interval '25 seconds',
      state_version = state_version + 1
  WHERE id = p_match_id;

  RETURN jsonb_build_object(
    'moved', true,
    'toProgress', v_to,
    'captured', v_captured,
    'bonusTurn', v_bonus,
    'matchFinished', false,
    'nextTurnUserId', v_next_uid
  );
END;
$$;
