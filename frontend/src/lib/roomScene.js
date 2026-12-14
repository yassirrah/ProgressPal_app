// Layout and movement helpers for the 2D study room. Everything is in "room units"
// (1000 x 600); the canvas scales them to whatever size it is rendered at.

export const ROOM_W = 1000;
export const ROOM_H = 600;
export const WALK_MIN_Y = 168;
export const WALK_SPEED = 150; // units per second
export const SPAWN = { x: 500, y: 560 };

const TABLE_W = 200;
const TABLE_H = 70;

const makeTable = (id, cx, cy) => ({ id, cx, cy, x: cx - TABLE_W / 2, y: cy - TABLE_H / 2, w: TABLE_W, h: TABLE_H });

export const TABLES = [
  makeTable('t1', 200, 262),
  makeTable('t2', 500, 262),
  makeTable('t3', 800, 262),
  makeTable('t4', 350, 452),
  makeTable('t5', 650, 452),
];

/** Two chairs on each long side of every table. `facing` is the direction a seated person looks. */
export const SEATS = TABLES.flatMap((table) => [
  { id: `${table.id}-a`, tableId: table.id, x: table.cx - 50, y: table.y - 22, facing: 'down', stand: { x: table.cx - 50, y: table.y - 50 } },
  { id: `${table.id}-b`, tableId: table.id, x: table.cx + 50, y: table.y - 22, facing: 'down', stand: { x: table.cx + 50, y: table.y - 50 } },
  { id: `${table.id}-c`, tableId: table.id, x: table.cx - 50, y: table.y + table.h + 22, facing: 'up', stand: { x: table.cx - 50, y: table.y + table.h + 50 } },
  { id: `${table.id}-d`, tableId: table.id, x: table.cx + 50, y: table.y + table.h + 22, facing: 'up', stand: { x: table.cx + 50, y: table.y + table.h + 50 } },
]);

export const PLANTS = [
  { x: 52, y: 196 }, { x: 948, y: 196 }, { x: 52, y: 556 }, { x: 948, y: 556 },
];

const FOOT_PAD = 12;
const OBSTACLES = [
  ...TABLES.map((t) => ({ x: t.x - FOOT_PAD, y: t.y - FOOT_PAD, w: t.w + FOOT_PAD * 2, h: t.h + FOOT_PAD * 2 })),
  ...PLANTS.map((p) => ({ x: p.x - 20, y: p.y - 18, w: 40, h: 30 })),
];

export const seatById = (id) => SEATS.find((seat) => seat.id === id) || null;

export const clampToFloor = (x, y) => ({
  x: Math.min(ROOM_W - 24, Math.max(24, x)),
  y: Math.min(ROOM_H - 14, Math.max(WALK_MIN_Y, y)),
});

export const isBlocked = (x, y) => {
  if (x < 24 || x > ROOM_W - 24 || y < WALK_MIN_Y || y > ROOM_H - 14) return true;
  return OBSTACLES.some((o) => x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h);
};

export const facingFromVector = (dx, dy, fallback = 'down') => {
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return fallback;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
};

/** Moves a point by (dx, dy), sliding along obstacles axis by axis. Returns the new point. */
export const moveWithCollision = (pos, dx, dy) => {
  let { x, y } = pos;
  if (!isBlocked(x + dx, y)) x += dx;
  if (!isBlocked(x, y + dy)) y += dy;
  return { x, y };
};

/** The free seat (if any) whose chair is under the given room point. */
export const seatAtPoint = (x, y, takenIds = new Set()) => SEATS.find(
  (seat) => !takenIds.has(seat.id) && Math.hypot(seat.x - x, seat.y - (y + 8)) < 26,
) || null;

export const SHIRT_COLORS = ['#7c5cff', '#f472b6', '#10b981', '#f59e0b', '#38bdf8', '#fb7185', '#a78bfa', '#34d399'];
const HAIR_COLORS = ['#2b1d4e', '#4a2c2a', '#8a5a2b', '#1c1c24', '#c07a3c', '#6b3b73'];
const SKIN_COLORS = ['#ffd9bf', '#f1c27d', '#c68642', '#8d5524', '#ffe3d1'];

const hashString = (value) => {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  return hash;
};

/** A stable look (shirt, hair, skin) for a user, derived from their id. */
export const appearanceFor = (key) => {
  const hash = hashString(String(key || 'guest'));
  return {
    shirt: SHIRT_COLORS[hash % SHIRT_COLORS.length],
    hair: HAIR_COLORS[(hash >> 3) % HAIR_COLORS.length],
    skin: SKIN_COLORS[(hash >> 6) % SKIN_COLORS.length],
    longHair: ((hash >> 9) & 1) === 1,
  };
};

// --- Pathfinding: tables block straight lines, so walk requests go through a coarse grid A*. ---
const CELL = 20;
const COLS = ROOM_W / CELL;
const ROWS = ROOM_H / CELL;
const cellCenter = (c, r) => ({ x: c * CELL + CELL / 2, y: r * CELL + CELL / 2 });
const cellOf = (p) => ({
  c: Math.min(COLS - 1, Math.max(0, Math.floor(p.x / CELL))),
  r: Math.min(ROWS - 1, Math.max(0, Math.floor(p.y / CELL))),
});
const cellWalkable = (c, r) => {
  const p = cellCenter(c, r);
  return !isBlocked(p.x, p.y);
};

const hasLineOfSight = (a, b) => {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.ceil(dist / 6);
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    if (isBlocked(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
  }
  return true;
};

const nearestWalkableCell = (p) => {
  const start = cellOf(p);
  if (cellWalkable(start.c, start.r)) return start;
  for (let radius = 1; radius < 8; radius += 1) {
    for (let dr = -radius; dr <= radius; dr += 1) {
      for (let dc = -radius; dc <= radius; dc += 1) {
        const c = start.c + dc;
        const r = start.r + dr;
        if (c >= 0 && r >= 0 && c < COLS && r < ROWS && cellWalkable(c, r)) return { c, r };
      }
    }
  }
  return null;
};

/** Waypoints (excluding the start, ending at `to`) that avoid tables and plants. Empty if unreachable. */
export const findPath = (from, to) => {
  if (hasLineOfSight(from, to)) return [to];
  const s = nearestWalkableCell(from);
  const g = nearestWalkableCell(to);
  if (!s || !g) return [];
  const key = (c, r) => r * COLS + c;
  const open = [{ ...s, f: 0, g: 0 }];
  const best = new Map([[key(s.c, s.r), 0]]);
  const parent = new Map();
  const closed = new Set();
  const heuristic = (c, r) => Math.hypot(c - g.c, r - g.r);
  let found = false;
  while (open.length) {
    let idx = 0;
    for (let i = 1; i < open.length; i += 1) if (open[i].f < open[idx].f) idx = i;
    const cur = open.splice(idx, 1)[0];
    const ck = key(cur.c, cur.r);
    if (closed.has(ck)) continue;
    closed.add(ck);
    if (cur.c === g.c && cur.r === g.r) { found = true; break; }
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (!dc && !dr) continue;
        const c = cur.c + dc;
        const r = cur.r + dr;
        if (c < 0 || r < 0 || c >= COLS || r >= ROWS || !cellWalkable(c, r)) continue;
        if (dc && dr && (!cellWalkable(cur.c + dc, cur.r) || !cellWalkable(cur.c, cur.r + dr))) continue;
        const nk = key(c, r);
        const ng = cur.g + (dc && dr ? 1.414 : 1);
        if (ng < (best.get(nk) ?? Infinity)) {
          best.set(nk, ng);
          parent.set(nk, ck);
          open.push({ c, r, g: ng, f: ng + heuristic(c, r) });
        }
      }
    }
  }
  if (!found) return [];
  const cells = [];
  for (let k = key(g.c, g.r); k !== undefined; k = parent.get(k)) {
    cells.push(cellCenter(k % COLS, Math.floor(k / COLS)));
  }
  cells.reverse();
  // String-pulling: drop waypoints that can be skipped with a clear straight line.
  const path = [];
  let anchor = from;
  for (let i = 0; i < cells.length; i += 1) {
    const next = cells[i + 1];
    if (!next || !hasLineOfSight(anchor, next)) {
      path.push(cells[i]);
      anchor = cells[i];
    }
  }
  path.push(to);
  return path;
};

export const EMOTES = ['wave', 'coffee', 'idea', 'sleepy', 'cheer'];
export const EMOTE_KEYS = { 1: 'wave', 2: 'coffee', 3: 'idea', 4: 'sleepy', 5: 'cheer' };
export const EMOTE_LABELS = { wave: 'Wave', coffee: 'Coffee break', idea: 'Idea!', sleepy: 'Sleepy', cheer: 'Cheer' };
