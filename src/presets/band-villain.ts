import type { BuiltInWorldCupPreset } from '../types';

export const bandVillainPreset: BuiltInWorldCupPreset = {
  id: 'band-villain',
  title: '밴드 빌런 월드컵',
  description: '최고의 밴드 빌런을 골라보세요!',
  icon: '🎸',
  theme: {
    gradient: {
      from: 'purple-500',
      via: 'pink-500',
      to: 'red-500',
    },
    accent: 'purple',
    glow: {
      primary: 'purple-500/30',
      secondary: 'pink-500/20',
    },
  },
  items: [
    { id: 'villain0', name: '회의/피드백 중에 악기 치는 사람', imageUrl: '/ideal-worldcup/presets/band-villain/villain0.webp' },
    { id: 'villain1', name: '항상 지각하는 사람', imageUrl: '/ideal-worldcup/presets/band-villain/villain1.webp' },
    { id: 'villain2', name: '합주만 시작하면 튜닝하는 기타', imageUrl: '/ideal-worldcup/presets/band-villain/villain2.webp' },
    { id: 'villain3', name: '연애하러 옴', imageUrl: '/ideal-worldcup/presets/band-villain/villain3.webp' },
    { id: 'villain4', name: '맨날 목 아픈 보컬', imageUrl: '/ideal-worldcup/presets/band-villain/villain4.webp' },
    { id: 'villain5', name: '점점 소리를 키우는 기타', imageUrl: '/ideal-worldcup/presets/band-villain/villain5.webp' },
    { id: 'villain6', name: '회의 다 해놓고 나중에 딴 소리', imageUrl: '/ideal-worldcup/presets/band-villain/villain6.webp' },
    { id: 'villain7', name: '피드백 이상하게 하는 사람', imageUrl: '/ideal-worldcup/presets/band-villain/villain7.webp' },
  ],
};
