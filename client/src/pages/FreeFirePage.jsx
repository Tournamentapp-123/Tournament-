import React from 'react';
import TournamentHub from '../components/TournamentHub.jsx';

export default function FreeFirePage() {
  return (
    <TournamentHub
      gameSlug="free-fire"
      gameName="FREE FIRE"
      tagline="Battle Royale Solo, Duo, Squad, Clash Squad, Lone Wolf & Free Match Tournaments"
      accentGradient="from-orange-600 via-red-700 to-slate-900"
      modes={[
        'Full Map Solo',
        'Full Map Duo',
        'Full Map Squad',
        'Clash Squad',
        'Lone Wolf',
        'Free Match',
      ]}
    />
  );
}
