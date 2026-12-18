// Quick pick: the best `n` players, keeping a sensible mix of roles.
const MIX = { BAT: 0.31, BOWL: 0.38, AR: 0.18, WK: 0.13 };

// Marquee first, then by set number (Batters 1 before Batters 2), then by base price.
const tier = (set) => (/^marquee/.test(set) ? 0 : Number(/^(?:bat|ar|wk|bowl)(\d)$/.exec(set)?.[1] || 9));
const strength = (p) => (10 - tier(p.set)) * 1000 + p.base * 2 + (p.capped ? 1 : 0);

export function quickPick(players, n, random = Math.random) {
  const ranked = players
    .filter((p) => !p.soldTo)
    .map((p) => ({ p, score: strength(p) + random() * 0.5 }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.p);
  const want = Math.max(0, Math.min(Math.floor(n) || 0, ranked.length));
  const chosen = new Set();
  for (const [role, share] of Object.entries(MIX)) {
    ranked
      .filter((p) => p.role === role)
      .slice(0, Math.floor(want * share))
      .forEach((p) => chosen.add(p.id));
  }
  for (const p of ranked) {
    if (chosen.size >= want) break;
    chosen.add(p.id);
  }
  return [...chosen];
}
