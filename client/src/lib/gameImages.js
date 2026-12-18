export const GAME_HERO_IMAGES = {
  'free-fire': '/images/free-fire-hero.jpg',
  bgmi: '/images/bgmi-hero.jpg',
  ludo: '/images/ludo-hero.jpg',
};

export const GAME_BANNER_IMAGES = {
  'free-fire': '/images/banner-free-fire.jpg',
  bgmi: '/images/banner-bgmi.jpg',
  ludo: '/images/banner-ludo.jpg',
};

export function getTournamentImage(gameSlug, matchFormat = '') {
  const fmt = String(matchFormat).toLowerCase();
  if (gameSlug === 'free-fire') {
    if (fmt.includes('solo') || fmt.includes('free')) return '/images/ff-solo.jpg';
    if (fmt.includes('clash') || fmt.includes('duo')) return '/images/ff-clash.jpg';
    if (fmt.includes('wolf')) return '/images/ff-lonewolf.jpg';
    return '/images/free-fire-hero.jpg';
  }
  if (gameSlug === 'bgmi') {
    if (fmt.includes('tdm')) return '/images/bgmi-tdm.jpg';
    if (fmt.includes('duo')) return '/images/bgmi-duo.jpg';
    if (fmt.includes('squad') || fmt.includes('custom')) return '/images/bgmi-squad.jpg';
    return '/images/bgmi-hero.jpg';
  }
  if (fmt.includes('1v1') || fmt.includes('2p')) return '/images/ludo-1v1.jpg';
  if (fmt.includes('room')) return '/images/ludo-rooms.jpg';
  if (fmt.includes('tournament') || fmt.includes('knockout') || fmt.includes('league')) {
    return '/images/ludo-brackets.jpg';
  }
  return '/images/ludo-hero.jpg';
}
