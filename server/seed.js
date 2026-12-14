// Franchises, and the default players and sets built from players.js.
// Everything here can also be changed per auction inside the app.
import { SETS } from './players.js';

export const FRANCHISES = [
  { code: 'CSK', name: 'Chennai Super Kings', color: '#f9cd05', folder: 1622 },
  { code: 'DC', name: 'Delhi Capitals', color: '#2f74d0', folder: 1396 },
  { code: 'GT', name: 'Gujarat Titans', color: '#8fb3d9', folder: 2879 },
  { code: 'KKR', name: 'Kolkata Knight Riders', color: '#8b5cf6', folder: 1873 },
  { code: 'LSG', name: 'Lucknow Super Giants', color: '#22d3ee', folder: 2880 },
  { code: 'MI', name: 'Mumbai Indians', color: '#3b82f6', folder: 1854 },
  { code: 'PBKS', name: 'Punjab Kings', color: '#ef4444', folder: 2040 },
  { code: 'RR', name: 'Rajasthan Royals', color: '#ec4899', folder: 1558 },
  { code: 'RCB', name: 'Royal Challengers Bengaluru', color: '#dc2626', folder: 2138 },
  { code: 'SRH', name: 'Sunrisers Hyderabad', color: '#f97316', folder: 1153 },
];

export const logoUrl = (folder) =>
  `https://www.iplt20.com/api/team-assets?pathname=${encodeURIComponent(`static/teams/${folder}/icon-dark.svg`)}&brand=ipl`;

export const DEFAULT_SETS = SETS.map(([id, name]) => ({ id, name }));

export function photoUrl(folder, id) {
  const path = encodeURIComponent(`player/8903/${folder}/${id}.png`);
  return `https://www.iplt20.com/_next/image?url=${encodeURIComponent(`/api/team-assets?pathname=${path}&brand=ipl`)}&w=384&q=75`;
}

const photoOf = (ref) => {
  const [source, id] = ref.split('/');
  if (!id) return '';
  return source === 'espn' ? `https://a.espncdn.com/i/headshots/cricket/players/full/${id}.png` : photoUrl(source, id);
};

export function defaultPlayers() {
  return SETS.flatMap(([set, , rows]) =>
    rows
      .trim()
      .split('\n')
      .map((row) => {
        const [name, role, base, team, flags, photo] = row.split('|').map((x) => x.trim());
        return {
          name,
          role,
          team,
          img: photoOf(photo),
          base: Number(base),
          set,
          overseas: flags.includes('O'),
          capped: !flags.includes('U'),
        };
      }),
  ).map((p, i) => ({ id: `p${i + 1}`, ...p }));
}
