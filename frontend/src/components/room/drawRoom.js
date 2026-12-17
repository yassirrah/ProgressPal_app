import {
  CANDELABRAS, CLOCKS, GLOBE, PARTITIONS, ROOM_H, ROOM_W, SEATS, SIDE_CASES, TABLES,
} from '../../lib/roomScene';

// The room is painted as pixel art. Everything in this file that takes a canvas context for the
// "low-res" layer works in pixels of a PX_W x PX_H canvas (one pixel = 2 room units); the finished
// layer is scaled up with smoothing off. Text, emotes and bubbles are drawn afterwards at full
// resolution (see the "overlay" section at the bottom).

export const PX_W = ROOM_W / 2;
export const PX_H = ROOM_H / 2;

const C = {
  outline: '#241208',
  woodDark: '#4a2a14',
  woodMid: '#7d4f27',
  woodLight: '#a8713a',
  woodHi: '#c99556',
  floorA: '#d2a566',
  floorB: '#c79a5c',
  floorSeam: '#a67a42',
  wall: '#9a6a38',
  wallDark: '#7a4f28',
  brickA: '#dfbd82',
  brickB: '#d2ad70',
  mortar: '#b08848',
  cream: '#f4e6bd',
  gold: '#e0aa45',
  goldDark: '#a8761f',
  red: '#9b2f35',
  redLight: '#bf4a4e',
  redDark: '#6c1f26',
  blue: '#7388a9',
  blueLight: '#93a8c8',
  blueDark: '#4c5f82',
  page: '#f3e8cc',
  pageShade: '#d8c8a0',
};

const BOOK_COLORS = [
  '#b9383f', '#d6803a', '#e3b94a', '#4f9a5a', '#3d7fb0', '#6f4fa8', '#a8454f', '#2f6e78',
  '#c9604a', '#7a8f3a', '#8b5a2b', '#d9d2b6',
];

const b = (ctx, x, y, w, h, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

// Seeded RNG so the pixel textures are identical every frame and for every player.
const makeRng = (seed) => {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
};

/* ------------------------------------------------------------------ static backdrop */

const bookRow = (ctx, rng, x, y, w, h) => {
  let bx = x;
  while (bx < x + w - 1) {
    if (rng() > 0.96) { bx += 3; continue; }
    const bw = 2 + Math.floor(rng() * 3);
    const bh = h - Math.floor(rng() * 4);
    const col = BOOK_COLORS[Math.floor(rng() * BOOK_COLORS.length)];
    b(ctx, bx, y + h - bh, Math.min(bw, x + w - bx), bh, col);
    b(ctx, bx, y + h - bh, 1, bh, 'rgba(255,255,255,0.22)');
    b(ctx, bx + bw - 1, y + h - bh, 1, bh, 'rgba(0,0,0,0.28)');
    if (bh > 6 && rng() > 0.5) b(ctx, bx, y + h - bh + 2, bw, 1, C.cream);
    bx += bw;
  }
  // an open book or two lying on the shelf, like in a real reading hall
  if (w > 40 && rng() > 0.4) {
    const ox = x + 8 + Math.floor(rng() * (w - 24));
    b(ctx, ox, y + h - 3, 7, 3, C.page);
    b(ctx, ox + 3, y + h - 3, 1, 3, C.pageShade);
  }
};

const bookcase = (ctx, rng, x, y, w, h, rows, { tone = 0 } = {}) => {
  b(ctx, x - 1, y - 1, w + 2, h + 2, C.outline);
  b(ctx, x, y, w, h, C.woodMid);
  b(ctx, x, y, w, 2, C.woodHi);
  b(ctx, x + 2, y + 3, w - 4, h - 5, tone ? '#2c1a0d' : '#35200f');
  const rowH = Math.floor((h - 5) / rows);
  for (let r = 0; r < rows; r += 1) {
    const ry = y + 3 + r * rowH;
    bookRow(ctx, rng, x + 3, ry + 1, w - 6, rowH - 4);
    b(ctx, x + 2, ry + rowH - 3, w - 4, 2, C.woodLight);
    b(ctx, x + 2, ry + rowH - 1, w - 4, 1, C.woodDark);
  }
  b(ctx, x, y + h - 2, w, 2, C.woodDark);
};

const drawFloor = (ctx, rng) => {
  b(ctx, 0, 0, PX_W, PX_H, C.wall);
  for (let y = 96; y < PX_H; y += 6) {
    const row = (y - 96) / 6;
    b(ctx, 0, y, PX_W, 6, row % 2 ? C.floorA : C.floorB);
    b(ctx, 0, y + 5, PX_W, 1, C.floorSeam);
    let x = (row * 37) % 60;
    while (x < PX_W) {
      b(ctx, x, y, 1, 5, C.floorSeam);
      x += 46 + Math.floor(rng() * 40);
    }
    for (let i = 0; i < 10; i += 1) {
      b(ctx, rng() * PX_W, y + 1 + rng() * 3, 2 + rng() * 4, 1, rng() > 0.5 ? 'rgba(255,235,190,0.3)' : 'rgba(120,70,20,0.22)');
    }
  }
};

const drawWall = (ctx, rng) => {
  b(ctx, 0, 0, PX_W, 96, C.wall);
  for (let x = 0; x < PX_W; x += 8) b(ctx, x, 0, 1, 96, 'rgba(0,0,0,0.12)');
  for (let y = 4; y < 96; y += 8) b(ctx, 0, y, PX_W, 1, 'rgba(0,0,0,0.1)');
  // light brick band along the bottom of the wall
  for (let row = 0; row < 3; row += 1) {
    const y = 84 + row * 4;
    b(ctx, 0, y, PX_W, 4, row % 2 ? C.brickB : C.brickA);
    for (let x = (row % 2) * 6; x < PX_W; x += 12) b(ctx, x, y, 1, 4, C.mortar);
    b(ctx, 0, y + 3, PX_W, 1, C.mortar);
  }
  // shelves along the back wall: left, right, and a central alcove
  bookcase(ctx, rng, 14, 14, 150, 66, 3);
  bookcase(ctx, rng, 336, 14, 150, 66, 3);
  bookcase(ctx, rng, 196, 6, 108, 54, 3);
  // angled side panels that frame the alcove
  [[166, 1], [304, -1]].forEach(([x]) => {
    b(ctx, x, 8, 30, 70, C.outline);
    b(ctx, x + 1, 9, 28, 68, '#5a3519');
    for (let r = 0; r < 4; r += 1) bookRow(ctx, rng, x + 3, 12 + r * 16, 24, 12);
    for (let r = 0; r < 4; r += 1) b(ctx, x + 2, 24 + r * 16, 26, 2, C.woodDark);
    b(ctx, x, 8, 30, 70, 'rgba(20,8,0,0.28)');
  });
};

const drawRaisedDesk = (ctx) => {
  // raised platform behind the staircase
  b(ctx, 190, 60, 120, 36, C.outline);
  b(ctx, 191, 61, 118, 34, '#d9ac6c');
  for (let y = 61; y < 95; y += 5) b(ctx, 191, y + 4, 118, 1, C.floorSeam);
  b(ctx, 191, 94, 118, 2, C.woodDark);
  // railing with posts
  [191, 207, 223, 277, 293].forEach((x) => {
    b(ctx, x, 86, 3, 8, C.woodMid);
    b(ctx, x, 85, 3, 1, C.woodHi);
  });
  b(ctx, 191, 85, 32, 2, C.woodLight);
  b(ctx, 277, 85, 33, 2, C.woodLight);
  // librarian's desk
  b(ctx, 209, 66, 82, 20, C.outline);
  b(ctx, 210, 67, 80, 18, C.woodLight);
  b(ctx, 210, 67, 80, 2, C.woodHi);
  b(ctx, 210, 77, 80, 8, C.woodMid);
  b(ctx, 210, 84, 80, 1, C.woodDark);
  for (let x = 214; x < 288; x += 10) b(ctx, x, 79, 6, 4, C.woodDark);
  // open ledger and papers
  b(ctx, 216, 69, 16, 7, C.page);
  b(ctx, 223, 69, 1, 7, C.pageShade);
  b(ctx, 268, 69, 14, 7, C.page);
  b(ctx, 274, 69, 1, 7, C.pageShade);
  for (let i = 0; i < 4; i += 1) b(ctx, 218, 70 + i * 1.5, 4, 1, C.pageShade);
  // the librarian: a calm older figure with a bun
  b(ctx, 241, 49, 18, 26, C.outline);
  b(ctx, 243, 56, 14, 17, '#4d8a62');
  b(ctx, 245, 52, 10, 9, '#f2d2b6');
  b(ctx, 244, 49, 12, 4, '#d9d4cc');
  b(ctx, 247, 46, 6, 4, '#d9d4cc');
  b(ctx, 246, 56, 8, 1, '#241208');
  b(ctx, 247, 56, 2, 1, '#241208');
  b(ctx, 251, 56, 2, 1, '#241208');
  b(ctx, 247, 59, 6, 1, '#c07a6a');
  b(ctx, 243, 66, 4, 3, '#f2d2b6');
  b(ctx, 253, 66, 4, 3, '#f2d2b6');
  b(ctx, 237, 69, 26, 3, C.page);
  // stairs down to the hall
  for (let i = 0; i < 3; i += 1) {
    const y = 96 + i * 10;
    b(ctx, 204, y, 92, 10, C.outline);
    b(ctx, 205, y, 90, 6, i % 2 ? '#e3b777' : '#dcae6d');
    b(ctx, 205, y + 6, 90, 3, C.woodMid);
    b(ctx, 205, y + 9, 90, 1, C.woodDark);
  }
  // stair rails
  [[200, 96], [296, 96]].forEach(([x, y]) => {
    b(ctx, x, y, 4, 32, C.woodMid);
    b(ctx, x, y, 4, 2, C.woodHi);
    b(ctx, x, y + 30, 4, 2, C.woodDark);
  });
};

const drawRunway = (ctx) => {
  const x = 215; const w = 70;
  b(ctx, x - 1, 96, w + 2, PX_H - 96, C.outline);
  b(ctx, x, 96, w, PX_H - 96, C.red);
  b(ctx, x, 96, 3, PX_H - 96, C.redDark);
  b(ctx, x + w - 3, 96, 3, PX_H - 96, C.redDark);
  b(ctx, x + 5, 96, 1, PX_H - 96, C.gold);
  b(ctx, x + w - 6, 96, 1, PX_H - 96, C.gold);
  b(ctx, x + 7, 96, 1, PX_H - 96, C.goldDark);
  b(ctx, x + w - 8, 96, 1, PX_H - 96, C.goldDark);
  // pattern of diamonds down the runway
  for (let y = 112; y < PX_H - 6; y += 14) {
    [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => b(ctx, x + w / 2 + dx * 2, y + dy * 2, 2, 2, C.redLight));
    b(ctx, x + w / 2, y, 2, 2, C.gold);
  }
  // threshold at the bottom
  b(ctx, x - 6, PX_H - 6, w + 12, 6, C.woodDark);
};

const drawRug = (ctx, rng, x, y, w, h) => {
  b(ctx, x - 1, y - 1, w + 2, h + 2, C.outline);
  b(ctx, x, y, w, h, C.blue);
  b(ctx, x + 3, y + 3, w - 6, h - 6, C.blueLight);
  b(ctx, x + 6, y + 6, w - 12, h - 12, C.blue);
  b(ctx, x + 2, y + 2, w - 4, 1, C.blueDark);
  b(ctx, x + 2, y + h - 3, w - 4, 1, C.blueDark);
  // woven diamonds along the border
  for (let dx = x + 8; dx < x + w - 8; dx += 6) {
    b(ctx, dx, y + 4, 2, 2, C.blueDark);
    b(ctx, dx, y + h - 6, 2, 2, C.blueDark);
  }
  for (let dy = y + 8; dy < y + h - 8; dy += 6) {
    b(ctx, x + 4, dy, 2, 2, C.blueDark);
    b(ctx, x + w - 6, dy, 2, 2, C.blueDark);
  }
  for (let i = 0; i < 40; i += 1) {
    b(ctx, x + 8 + rng() * (w - 16), y + 8 + rng() * (h - 16), 1, 1, rng() > 0.5 ? C.blueLight : C.blueDark);
  }
  // fringe
  for (let fx = x + 2; fx < x + w - 2; fx += 2) {
    b(ctx, fx, y - 2, 1, 1, C.cream);
    b(ctx, fx, y + h + 1, 1, 1, C.cream);
  }
};

const drawPartition = (ctx, rng, r) => {
  // a free-standing bookcase seen from the front, with turned posts on top
  const x = r.x / 2; const y = r.y / 2; const w = r.w / 2; const h = r.h / 2;
  for (let px = x + 4; px < x + w - 2; px += 14) {
    b(ctx, px, y - 6, 3, 6, C.woodMid);
    b(ctx, px - 1, y - 8, 5, 2, C.woodHi);
  }
  bookcase(ctx, rng, x, y, w, h, 3, { tone: 1 });
  b(ctx, x - 1, y + h, w + 2, 3, 'rgba(40,20,5,0.35)');
};

const drawSideCase = (ctx, rng, r) => {
  const x = r.x / 2; const y = r.y / 2; const w = r.w / 2; const h = r.h / 2;
  bookcase(ctx, rng, x, y, w, h, 4);
  b(ctx, x - 1, y + h, w + 2, 3, 'rgba(40,20,5,0.35)');
};

const drawVase = (ctx, x, y) => {
  // flowers
  [[-5, -14, '#e06a8a'], [0, -17, '#f08aa5'], [5, -13, '#e06a8a'], [-2, -11, '#f6a3b8'], [3, -10, '#f08aa5']].forEach(([dx, dy, col]) => {
    b(ctx, x + dx - 2, y + dy - 2, 4, 4, C.outline);
    b(ctx, x + dx - 1, y + dy - 1, 2, 2, col);
  });
  [[-4, -10], [0, -12], [4, -9]].forEach(([dx, dy]) => b(ctx, x + dx, y + dy, 1, 8, '#3f7a4a'));
  b(ctx, x - 3, y - 6, 3, 2, '#4f9a5a');
  b(ctx, x + 1, y - 7, 3, 2, '#4f9a5a');
  // vase
  b(ctx, x - 6, y - 3, 12, 15, C.outline);
  b(ctx, x - 5, y - 2, 10, 13, '#d8d4d0');
  b(ctx, x - 5, y - 2, 3, 13, '#f3f0ec');
  b(ctx, x + 2, y - 2, 3, 13, '#b5b0ac');
  b(ctx, x - 5, y + 3, 10, 2, '#8da0c0');
  b(ctx, x - 4, y + 11, 8, 2, 'rgba(0,0,0,0.25)');
};

const drawFrame = (ctx) => {
  // dark outer frame with a cream dotted trim, like the edge of a game map
  b(ctx, 0, 0, PX_W, 4, C.outline);
  b(ctx, 0, 0, 4, PX_H, C.outline);
  b(ctx, PX_W - 4, 0, 4, PX_H, C.outline);
  b(ctx, 0, PX_H - 3, 213, 3, C.outline);
  b(ctx, 287, PX_H - 3, 213, 3, C.outline);
  for (let x = 4; x < PX_W - 4; x += 3) b(ctx, x, 4, 2, 2, C.cream);
  for (let y = 4; y < PX_H - 4; y += 3) {
    b(ctx, 4, y, 2, 2, C.cream);
    b(ctx, PX_W - 6, y, 2, 2, C.cream);
  }
  for (let x = 4; x < 211; x += 3) b(ctx, x, PX_H - 6, 2, 2, C.cream);
  for (let x = 289; x < PX_W - 4; x += 3) b(ctx, x, PX_H - 6, 2, 2, C.cream);
  b(ctx, 4, 6, PX_W - 8, 1, C.woodDark);
};

/** The whole static room, painted once. */
export const drawBackdrop = (ctx) => {
  const rng = makeRng(20241);
  drawFloor(ctx, rng);
  drawWall(ctx, rng);
  // floor shadow cast by the wall
  b(ctx, 0, 96, PX_W, 2, 'rgba(60,30,10,0.35)');
  b(ctx, 0, 98, PX_W, 2, 'rgba(60,30,10,0.18)');
  drawRug(ctx, rng, 30, 135, 172, 160);
  drawRug(ctx, rng, 298, 135, 172, 160);
  drawRunway(ctx);
  drawRaisedDesk(ctx);
  PARTITIONS.forEach((r) => drawPartition(ctx, rng, r));
  SIDE_CASES.forEach((r) => drawSideCase(ctx, rng, r));
  drawVase(ctx, 30, 96);
  drawVase(ctx, 470, 96);
  drawFrame(ctx);
};

/* ------------------------------------------------------------------ animated furniture */

const drawClock = (ctx, r, time) => {
  const x = r.x / 2; const y = r.y / 2; const w = r.w / 2; const h = r.h / 2;
  b(ctx, x - 1, y - 1, w + 2, h + 2, C.outline);
  b(ctx, x, y, w, h, C.woodMid);
  b(ctx, x, y, w, 3, C.woodHi);
  b(ctx, x + 2, y + 3, w - 4, 14, C.outline);
  b(ctx, x + 3, y + 4, w - 6, 12, C.cream);
  b(ctx, x + w / 2 - 1, y + 5, 1, 5, C.outline);
  b(ctx, x + w / 2 - 1, y + 9, 4, 1, C.outline);
  b(ctx, x + 2, y + 19, w - 4, h - 22, '#3a2210');
  b(ctx, x + 3, y + 20, w - 6, h - 24, '#4d2f16');
  // pendulum
  const swing = Math.round(Math.sin(time * 3.2) * 3);
  b(ctx, x + w / 2 - 0.5 + swing / 2, y + 22, 1, h - 34, C.gold);
  b(ctx, x + w / 2 - 2 + swing, y + h - 14, 4, 4, C.gold);
  b(ctx, x - 1, y + h, w + 2, 2, 'rgba(40,20,5,0.4)');
};

const drawCandelabra = (ctx, p, time, seed) => {
  const x = Math.round(p.x / 2); const y = Math.round(p.y / 2);
  b(ctx, x - 4, y - 2, 8, 3, C.outline);
  b(ctx, x - 3, y - 2, 6, 2, C.goldDark);
  b(ctx, x - 1, y - 16, 2, 15, C.goldDark);
  b(ctx, x - 6, y - 19, 13, 2, C.goldDark);
  [-6, 0, 6].forEach((dx, i) => {
    b(ctx, x + dx - 1, y - 24, 3, 5, C.cream);
    const flick = Math.sin(time * 9 + seed + i * 2);
    b(ctx, x + dx, y - 27 - (flick > 0.3 ? 1 : 0), 1, 3, '#ffcf5c');
    b(ctx, x + dx, y - 27 - (flick > 0.3 ? 1 : 0), 1, 1, '#fff1b0');
  });
  b(ctx, x - 4, y + 1, 8, 1, 'rgba(0,0,0,0.25)');
};

const drawCandleGlow = (ctx, p, time, seed) => {
  const x = p.x / 2; const y = p.y / 2 - 22;
  const pulse = 0.85 + 0.15 * Math.sin(time * 5 + seed);
  const g = ctx.createRadialGradient(x, y, 1, x, y, 40);
  g.addColorStop(0, `rgba(255,205,120,${0.3 * pulse})`);
  g.addColorStop(1, 'rgba(255,205,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 40, y - 40, 80, 80);
};

const drawGlobe = (ctx, time) => {
  const x = Math.round(GLOBE.x / 2); const y = Math.round(GLOBE.y / 2);
  b(ctx, x - 12, y + 8, 24, 5, 'rgba(0,0,0,0.3)');
  // stand
  b(ctx, x - 9, y + 5, 18, 5, C.outline);
  b(ctx, x - 8, y + 6, 16, 3, C.woodMid);
  b(ctx, x - 2, y + 2, 4, 5, C.woodDark);
  // sphere
  b(ctx, x - 12, y - 14, 24, 20, C.outline);
  b(ctx, x - 10, y - 16, 20, 24, C.outline);
  b(ctx, x - 11, y - 15, 22, 22, '#2e7bb8');
  b(ctx, x - 9, y - 16, 18, 24, '#2e7bb8');
  // continents slide slowly around the globe
  const shift = Math.floor((time * 2) % 24);
  const land = [[2, -10, 7, 5], [5, -4, 5, 6], [12, -11, 5, 4], [14, -3, 4, 5], [18, -8, 4, 3]];
  land.forEach(([lx, ly, lw, lh]) => {
    const px = ((lx + shift) % 24) - 12;
    if (px > -10 && px + lw < 11) b(ctx, x + px, y + ly, lw, lh, '#4f9a5a');
  });
  b(ctx, x - 8, y - 14, 5, 3, 'rgba(255,255,255,0.35)');
  b(ctx, x + 4, y - 2, 6, 8, 'rgba(0,0,40,0.22)');
  // brass meridian
  b(ctx, x - 12, y - 4, 1, 14, C.gold);
};

const drawDesk = (ctx, t, occupiedSeatIds, time) => {
  const x = Math.round(t.x / 2); const y = Math.round(t.y / 2); const w = t.w / 2; const h = t.h / 2;
  b(ctx, x - 1, y - 1, w + 2, h + 2, C.outline);
  b(ctx, x, y, w, h - 8, C.woodLight);
  b(ctx, x, y, w, 2, C.woodHi);
  for (let gy = y + 5; gy < y + h - 8; gy += 5) {
    b(ctx, x + 2, gy, w - 4, 1, 'rgba(70,35,10,0.28)');
    b(ctx, x + 6, gy + 2, w - 18, 1, 'rgba(255,230,170,0.18)');
  }
  b(ctx, x, y + h - 8, w, 8, C.woodMid);
  b(ctx, x, y + h - 8, w, 1, C.woodHi);
  b(ctx, x + 3, y + h - 6, 6, 5, C.woodDark);
  b(ctx, x + w - 9, y + h - 6, 6, 5, C.woodDark);
  b(ctx, x - 1, y + h + 1, w + 2, 3, 'rgba(40,20,5,0.35)');
  // a little brass lamp in the middle
  b(ctx, x + w / 2 - 1, y + 7, 3, 6, C.goldDark);
  b(ctx, x + w / 2 - 3, y + 5, 7, 3, C.gold);
  // open books and a mug at occupied seats
  SEATS.filter((s) => s.tableId === t.id && occupiedSeatIds.has(s.id)).forEach((s) => {
    const sx = Math.round(s.x / 2);
    const by = s.facing === 'down' ? y + 3 : y + h - 17;
    b(ctx, sx - 8, by - 1, 16, 10, C.outline);
    b(ctx, sx - 7, by, 7, 8, C.page);
    b(ctx, sx + 1, by, 6, 8, C.page);
    b(ctx, sx, by, 1, 8, C.pageShade);
    for (let i = 0; i < 3; i += 1) {
      b(ctx, sx - 6, by + 1 + i * 2, 5, 1, C.pageShade);
      b(ctx, sx + 2, by + 1 + i * 2, 4, 1, C.pageShade);
    }
    const mx = sx + 13;
    b(ctx, mx - 3, by + 2, 6, 6, C.outline);
    b(ctx, mx - 2, by + 3, 4, 4, '#c8503e');
    b(ctx, mx + 2, by + 4, 2, 2, C.outline);
    const phase = Math.floor(time * 2 + sx) % 3;
    b(ctx, mx - 1 + (phase === 1 ? 1 : 0), by - 1, 1, 2, 'rgba(255,255,255,0.6)');
    b(ctx, mx + (phase === 2 ? 1 : 0), by - 4, 1, 2, 'rgba(255,255,255,0.35)');
  });
};

const drawChair = (ctx, s) => {
  const x = Math.round(s.x / 2); const y = Math.round(s.y / 2);
  b(ctx, x - 7, y + 4, 14, 3, 'rgba(40,20,5,0.3)');
  b(ctx, x - 6, y - 4, 12, 9, C.outline);
  b(ctx, x - 5, y - 3, 10, 7, C.woodLight);
  b(ctx, x - 5, y - 3, 10, 2, C.woodHi);
  b(ctx, x - 4, y, 8, 3, C.red);
  const backY = s.facing === 'down' ? y - 11 : y + 3;
  b(ctx, x - 6, backY - 1, 12, 8, C.outline);
  b(ctx, x - 5, backY, 10, 6, C.woodMid);
  b(ctx, x - 5, backY, 10, 1, C.woodHi);
  b(ctx, x - 3, backY + 2, 1, 4, C.woodDark);
  b(ctx, x + 2, backY + 2, 1, 4, C.woodDark);
};

/** Depth-keyed drawables for everything that animates or that people can stand in front of. */
export const drawProps = (ctx, occupiedSeatIds, time = 0) => {
  const items = [];
  CLOCKS.forEach((r) => items.push({ depth: r.y + r.h, draw: () => drawClock(ctx, r, time) }));
  TABLES.forEach((t) => items.push({ depth: t.y + t.h, draw: () => drawDesk(ctx, t, occupiedSeatIds, time) }));
  SEATS.forEach((s) => items.push({ depth: s.y - 1, draw: () => drawChair(ctx, s) }));
  items.push({ depth: GLOBE.y + 14, draw: () => drawGlobe(ctx, time) });
  CANDELABRAS.forEach((p, i) => items.push({
    depth: p.y,
    draw: () => { drawCandleGlow(ctx, p, time, i * 1.7); drawCandelabra(ctx, p, time, i * 1.7); },
  }));
  return items;
};

/* ------------------------------------------------------------------ pixel characters */

/** Height in room units from the feet to the top of the head, used to place labels above people. */
export const LABEL_OFFSET = 52;

const darkenPx = (hex, amount) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v * (1 - amount))));
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
};

/** A chibi pixel person. (x, y) is where their feet touch the floor, in room units. */
export const drawCharacter = (ctx, c) => {
  const { facing, pose, phase, look } = c;
  const fx = Math.round(c.x / 2);
  const fy = Math.round(c.y / 2);
  const walking = pose === 'walk';
  const sitting = pose === 'sit';
  const step = walking ? (Math.sin(phase) > 0 ? 1 : -1) : 0;
  const bob = walking && Math.sin(phase * 2) > 0 ? -1 : 0;
  const side = facing === 'left' || facing === 'right';
  const dir = facing === 'left' ? -1 : 1;
  const by = fy + bob;
  const shirtDark = darkenPx(look.shirt, 0.28);

  b(ctx, fx - 6, fy - 1, 12, 3, 'rgba(40,20,5,0.3)');

  const bodyTop = by - (sitting ? 10 : 12);
  const headTop = bodyTop - 8;

  if (!sitting) {
    const pants = '#3b2d5c';
    if (side) {
      b(ctx, fx - 3 + step * 2, by - 5, 3, 5, C.outline);
      b(ctx, fx + 0 - step * 2, by - 5, 3, 5, C.outline);
      b(ctx, fx - 2 + step * 2, by - 5, 2, 4, pants);
      b(ctx, fx + 1 - step * 2, by - 5, 2, 4, pants);
      b(ctx, fx - 2 + step * 2 + (dir > 0 ? 0 : -1), by - 1, 3, 1, '#2a1c14');
      b(ctx, fx + 1 - step * 2 + (dir > 0 ? 0 : -1), by - 1, 3, 1, '#2a1c14');
    } else {
      const lift = walking ? 1 : 0;
      b(ctx, fx - 4, by - 5 - (step > 0 ? lift : 0), 4, 5 + (step > 0 ? lift : 0), C.outline);
      b(ctx, fx + 0, by - 5 - (step < 0 ? lift : 0), 4, 5 + (step < 0 ? lift : 0), C.outline);
      b(ctx, fx - 3, by - 5 - (step > 0 ? lift : 0), 2, 4 + (step > 0 ? lift : 0), pants);
      b(ctx, fx + 1, by - 5 - (step < 0 ? lift : 0), 2, 4 + (step < 0 ? lift : 0), pants);
      b(ctx, fx - 3, by - 1 - (step > 0 ? lift : 0), 2, 1, '#2a1c14');
      b(ctx, fx + 1, by - 1 - (step < 0 ? lift : 0), 2, 1, '#2a1c14');
    }
  }

  // arms behind the torso when seen from the side
  const armY = bodyTop + 1;
  if (!sitting && side) b(ctx, fx - 1 - step, armY, 2, 5, shirtDark);

  // torso
  b(ctx, fx - 5, bodyTop - 1, 10, 9, C.outline);
  b(ctx, fx - 4, bodyTop, 8, 7, look.shirt);
  b(ctx, fx + 1, bodyTop, 3, 7, shirtDark);
  b(ctx, fx - 4, bodyTop, 8, 1, 'rgba(255,255,255,0.25)');
  if (!side) b(ctx, fx - 1, bodyTop, 2, 2, C.cream);

  // arms in front
  if (sitting) {
    b(ctx, fx - 6, bodyTop + 1, 2, 6, C.outline);
    b(ctx, fx + 4, bodyTop + 1, 2, 6, C.outline);
    b(ctx, fx - 5, bodyTop + 2, 1, 4, shirtDark);
    b(ctx, fx + 4, bodyTop + 2, 1, 4, shirtDark);
    b(ctx, fx - 5, bodyTop + 6, 1, 1, look.skin);
    b(ctx, fx + 4, bodyTop + 6, 1, 1, look.skin);
  } else if (!side) {
    b(ctx, fx - 6, armY - (step > 0 ? 1 : 0), 2, 6, C.outline);
    b(ctx, fx + 4, armY - (step < 0 ? 1 : 0), 2, 6, C.outline);
    b(ctx, fx - 5, armY - (step > 0 ? 1 : 0), 1, 5, shirtDark);
    b(ctx, fx + 4, armY - (step < 0 ? 1 : 0), 1, 5, shirtDark);
    b(ctx, fx - 5, armY + 4 - (step > 0 ? 1 : 0), 1, 1, look.skin);
    b(ctx, fx + 4, armY + 4 - (step < 0 ? 1 : 0), 1, 1, look.skin);
  }

  // head
  if (look.longHair && facing !== 'down') b(ctx, fx - 5, headTop, 10, 14, C.outline);
  b(ctx, fx - 5, headTop - 1, 10, 9, C.outline);
  b(ctx, fx - 4, headTop, 8, 7, look.skin);
  const hair = look.hair;
  const hairHi = 'rgba(255,255,255,0.22)';
  if (facing === 'up') {
    b(ctx, fx - 4, headTop, 8, 7, hair);
    if (look.longHair) b(ctx, fx - 4, headTop + 7, 8, 5, hair);
    b(ctx, fx - 3, headTop + 1, 3, 1, hairHi);
  } else if (side) {
    b(ctx, fx - 4, headTop, 8, 3, hair);
    b(ctx, dir > 0 ? fx - 4 : fx + 1, headTop + 3, 3, 4, hair);
    if (look.longHair) b(ctx, dir > 0 ? fx - 4 : fx + 1, headTop + 7, 3, 5, hair);
    b(ctx, fx + dir * 2 - (dir < 0 ? 1 : 0), headTop + 4, 1, 2, C.outline);
    b(ctx, fx - 3, headTop + 1, 3, 1, hairHi);
  } else {
    b(ctx, fx - 4, headTop, 8, 3, hair);
    b(ctx, fx - 4, headTop + 3, 2, 2, hair);
    b(ctx, fx + 2, headTop + 3, 2, 2, hair);
    if (look.longHair) {
      b(ctx, fx - 4, headTop + 5, 1, 6, hair);
      b(ctx, fx + 3, headTop + 5, 1, 6, hair);
    }
    b(ctx, fx - 2, headTop + 4, 1, 2, C.outline);
    b(ctx, fx + 1, headTop + 4, 1, 2, C.outline);
    b(ctx, fx - 3, headTop + 6, 1, 1, 'rgba(230,100,120,0.5)');
    b(ctx, fx + 2, headTop + 6, 1, 1, 'rgba(230,100,120,0.5)');
    b(ctx, fx - 3, headTop + 1, 3, 1, hairHi);
  }
};

/** The library cat, drawn as a small pixel sprite. */
export const drawCat = (ctx, cat, time) => {
  const x = Math.round(cat.x / 2);
  const y = Math.round(cat.y / 2);
  const dir = cat.facing === 'left' ? -1 : 1;
  const fur = '#c9b5ee';
  const dark = '#9a82d0';
  const at = (dx, w) => (dir > 0 ? x + dx : x - dx - w + 1);
  b(ctx, x - 6, y - 1, 12, 2, 'rgba(40,20,5,0.3)');
  if (cat.napping) {
    b(ctx, x - 6, y - 5, 12, 6, C.outline);
    b(ctx, x - 5, y - 4, 10, 4, fur);
    b(ctx, x - 5, y - 4, 10, 1, '#e3d6f8');
    b(ctx, at(-5, 3), y - 5, 3, 3, dark);
    const zRise = Math.floor((time * 5) % 10);
    ctx.globalAlpha = 1 - zRise / 10;
    b(ctx, x + 4, y - 10 - zRise, 3, 1, C.cream);
    b(ctx, x + 5, y - 9 - zRise, 1, 1, C.cream);
    b(ctx, x + 4, y - 8 - zRise, 3, 1, C.cream);
    ctx.globalAlpha = 1;
    return;
  }
  const stride = cat.moving ? (Math.sin(time * 14) > 0 ? 1 : -1) : 0;
  const tailUp = Math.sin(time * 3) > 0 ? 1 : 0;
  b(ctx, at(-8, 2), y - 8 - tailUp, 2, 5, dark);
  b(ctx, at(-5, 10), y - 7, 10, 6, C.outline);
  b(ctx, at(-4, 8), y - 6, 8, 4, fur);
  b(ctx, at(-4, 8), y - 6, 8, 1, '#e3d6f8');
  b(ctx, at(-3 + stride, 2), y - 2, 2, 2, dark);
  b(ctx, at(2 - stride, 2), y - 2, 2, 2, dark);
  b(ctx, at(3, 5), y - 10, 5, 5, C.outline);
  b(ctx, at(4, 4), y - 9, 4, 4, fur);
  b(ctx, at(4, 1), y - 11, 1, 2, fur);
  b(ctx, at(7, 1), y - 11, 1, 2, fur);
  b(ctx, at(6, 1), y - 8, 1, 1, C.outline);
};

/* ------------------------------------------------------------------ crisp overlay (full resolution) */

const rr = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};

const FONT = '"Plus Jakarta Sans Variable", system-ui, sans-serif';

export const drawNameTag = (ctx, x, y, name, { isSelf, isHost, paused }) => {
  const label = `${isHost ? '★ ' : ''}${name}${paused ? ' · break' : ''}`;
  ctx.font = `600 12px ${FONT}`;
  const w = ctx.measureText(label).width + 14;
  ctx.fillStyle = isSelf ? 'rgba(109,74,255,0.95)' : 'rgba(36,18,8,0.82)';
  rr(ctx, x - w / 2, y - LABEL_OFFSET - 22, w, 18, 9);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - LABEL_OFFSET - 12.5);
};

export const drawBubble = (ctx, x, y, text) => {
  const clipped = text.length > 34 ? `${text.slice(0, 33)}…` : text;
  ctx.font = `500 13px ${FONT}`;
  const w = Math.min(220, ctx.measureText(clipped).width + 20);
  const top = y - LABEL_OFFSET - 62;
  ctx.fillStyle = '#fff8e8';
  rr(ctx, x - w / 2, top, w, 26, 6);
  ctx.fill();
  ctx.strokeStyle = '#241208';
  ctx.lineWidth = 2;
  rr(ctx, x - w / 2, top, w, 26, 6);
  ctx.stroke();
  ctx.fillStyle = '#fff8e8';
  ctx.beginPath();
  ctx.moveTo(x - 6, top + 25);
  ctx.lineTo(x, top + 34);
  ctx.lineTo(x + 6, top + 25);
  ctx.fill();
  ctx.fillStyle = '#241208';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(clipped, x, top + 13.5, 200);
};

/** Brass plaque on the librarian's desk showing the shared focus timer. */
export const drawHud = (ctx, label, paused) => {
  ctx.fillStyle = '#241208';
  rr(ctx, ROOM_W / 2 - 84, 143, 168, 26, 5);
  ctx.fill();
  ctx.fillStyle = paused ? '#f2c14e' : '#e0aa45';
  rr(ctx, ROOM_W / 2 - 82, 145, 164, 22, 4);
  ctx.fill();
  ctx.fillStyle = '#3b2208';
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${paused ? 'Paused' : 'Focused'} ${label}`, ROOM_W / 2, 156.5);
};

export const EMOTE_GLYPHS = { wave: '👋', coffee: '☕', idea: '💡', sleepy: '😴', cheer: '🎉' };

/** A small emoji that floats up from a character and fades. `age` is 0..1. */
export const drawEmote = (ctx, x, y, glyph, age) => {
  ctx.globalAlpha = Math.max(0, 1 - Math.max(0, age - 0.6) / 0.4);
  ctx.font = '26px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const wobble = Math.sin(age * 14) * 4;
  ctx.fillText(glyph, x + wobble, y - LABEL_OFFSET - 30 - age * 30);
  ctx.globalAlpha = 1;
};

/** Slow dust motes drifting through the lamp light. */
export const drawMotes = (ctx, time) => {
  ctx.fillStyle = 'rgba(255,238,200,0.6)';
  for (let i = 0; i < 24; i += 1) {
    const bx = (i * 137) % ROOM_W;
    const by = 200 + ((i * 89) % 360);
    const x = bx + Math.sin(time * 0.3 + i) * 18;
    const y = by + ((time * (4 + (i % 5)) + i * 40) % 40) - 20;
    ctx.globalAlpha = 0.2 + 0.25 * Math.sin(time + i * 1.7);
    ctx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, 2, 2);
  }
  ctx.globalAlpha = 1;
};

/** Soft vignette over the finished frame. */
export const makeOverlay = (width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const v = ctx.createRadialGradient(width / 2, height * 0.55, height * 0.45, width / 2, height * 0.55, height * 1.0);
  v.addColorStop(0, 'rgba(30,12,0,0)');
  v.addColorStop(1, 'rgba(30,12,0,0.32)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, width, height);
  return canvas;
};
