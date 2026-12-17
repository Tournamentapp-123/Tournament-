import React from 'react';
import TournamentHub from '../components/TournamentHub.jsx';

export default function BgmiPage() {
  return (
    <TournamentHub
      gameSlug="bgmi"
      gameName="BGMI"
      tagline="Battlegrounds Mobile India Solo, Duo, Squad, TDM & Custom Room Championships"
      accentGradient="from-amber-600 via-yellow-800 to-slate-900"
      modes={['Solo', 'Duo', 'Squad', 'TDM', 'Custom Room']}
    />
  );
}
