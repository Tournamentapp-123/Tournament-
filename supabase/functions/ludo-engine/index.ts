// Supabase Edge Function: ludo-engine
// Handles authenticated server-authoritative Ludo actions via Supabase RPCs + bracket advancement.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const authHeader = req.headers.get('Authorization') ?? '';

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const adminClient = createClient(supabaseUrl, serviceKey);

    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { action, matchId, tokenIndex } = body;

    if (action === 'roll') {
      const { data, error } = await userClient.rpc('ludo_roll_dice', {
        p_match_id: matchId,
      });
      if (error) throw error;
      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'move') {
      const { data, error } = await userClient.rpc('ludo_move_token', {
        p_match_id: matchId,
        p_token_index: tokenIndex,
      });
      if (error) throw error;

      // If match finished and belongs to a tournament, advance winner in bracket
      if (data?.matchFinished && data?.winnerId) {
        const { data: matchRow } = await adminClient
          .from('ludo_matches')
          .select('tournament_match_id')
          .eq('id', matchId)
          .single();

        if (matchRow?.tournament_match_id) {
          const { data: tm } = await adminClient
            .from('ludo_tournament_matches')
            .select('*')
            .eq('id', matchRow.tournament_match_id)
            .single();

          if (tm) {
            await adminClient
              .from('ludo_tournament_matches')
              .update({ winner_id: data.winnerId, status: 'completed' })
              .eq('id', tm.id);

            if (tm.next_tournament_match_id) {
              const { data: nextTm } = await adminClient
                .from('ludo_tournament_matches')
                .select('*')
                .eq('id', tm.next_tournament_match_id)
                .single();

              if (nextTm) {
                const updatedPlayers = Array.from(
                  new Set([...(nextTm.player_ids || []), data.winnerId])
                );
                await adminClient
                  .from('ludo_tournament_matches')
                  .update({
                    player_ids: updatedPlayers,
                    status: updatedPlayers.length >= 2 ? 'ready' : 'pending',
                  })
                  .eq('id', nextTm.id);
              }
            } else {
              await adminClient
                .from('ludo_tournaments')
                .update({
                  winner_id: data.winnerId,
                  status: 'completed',
                  completed_at: new Date().toISOString(),
                })
                .eq('id', tm.tournament_id);
            }
          }
        }
      }

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Unsupported action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Server error' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
