// Batting-order slots for the Playing 12: always 12 positions, empty ones are null.
// Pure functions with no imports, shared by the app and the server tests.

export const SLOTS = 12;

// Any saved order (older saves are a plain list) as exactly 12 slots.
export function toSlots(ids = []) {
  const out = Array.from({ length: SLOTS }, (_, i) => ids[i] ?? null);
  return out;
}

// Puts a player at a position (0-based). If someone is already there, they and the players
// below move down one, but only as far as the next empty slot; with no empty slot below, the
// player at 12 drops to the bench. Moving a player who is already in the 12 first frees their
// old slot, so moving 8 to 3 shifts 3–7 down by one.
export function placeAt(slots, id, pos) {
  const s = toSlots(slots).map((x) => (x === id ? null : x));
  if (s[pos] === null) {
    s[pos] = id;
    return s;
  }
  let gap = s.indexOf(null, pos);
  if (gap < 0) gap = SLOTS - 1; // nothing free below: the last player leaves the 12
  for (let i = gap; i > pos; i--) s[i] = s[i - 1];
  s[pos] = id;
  return s;
}

// Swaps a slot with the one above (-1) or below (+1); either may be empty.
export function swap(slots, pos, dir) {
  const s = toSlots(slots);
  const to = pos + dir;
  if (to < 0 || to >= SLOTS) return s;
  [s[pos], s[to]] = [s[to], s[pos]];
  return s;
}

export const remove = (slots, id) => toSlots(slots).map((x) => (x === id ? null : x));
