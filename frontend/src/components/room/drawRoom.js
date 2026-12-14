import { PLANTS, ROOM_H, ROOM_W, SEATS, TABLES } from '../../lib/roomScene';

const rr = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};

// Small seeded RNG so the textures are identical on every render and for every player.
const makeRng = (seed) => {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
};

const shadeHex = (hex, amt) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
};

const speckle = (ctx, rng, x, y, w, h, count, light, dark) => {
  for (let i = 0; i < count; i += 1) {
    ctx.fillStyle = rng() > 0.5 ? light : dark;
    ctx.fillRect(x + rng() * w, y + rng() * h, 1 + rng() * 1.5, 1);
  }
};

const drawFloor = (ctx, rng) => {
  const plankH = 24;
  const tones = ['#b9875a', '#c2915f', '#b07f54', '#bb8c5e', '#a97a50'];
  let row = 0;
  for (let y = 160; y < ROOM_H; y += plankH, row += 1) {
    let x = -((row * 97) % 220);
    while (x < ROOM_W) {
      const w = 170 + Math.floor(rng() * 110);
      const base = tones[Math.floor(rng() * tones.length)];
      const g = ctx.createLinearGradient(0, y, 0, y + plankH);
      g.addColorStop(0, shadeHex(base, 0.045));
      g.addColorStop(1, shadeHex(base, -0.05));
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, plankH);
      // wood grain streaks
      for (let i = 0; i < 9; i += 1) {
        const gy = y + 2 + rng() * (plankH - 4);
        ctx.strokeStyle = rng() > 0.5 ? 'rgba(90,50,20,0.16)' : 'rgba(255,225,180,0.12)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x + 2, gy);
        ctx.bezierCurveTo(x + w * 0.3, gy + (rng() - 0.5) * 3, x + w * 0.65, gy + (rng() - 0.5) * 3, x + w - 2, gy + (rng() - 0.5) * 2);
        ctx.stroke();
      }
      // occasional knot
      if (rng() > 0.82) {
        const kx = x + 20 + rng() * (w - 40);
        const ky = y + plankH / 2;
        ctx.strokeStyle = 'rgba(80,45,20,0.35)';
        ctx.lineWidth = 1;
        [3, 5].forEach((r) => { ctx.beginPath(); ctx.ellipse(kx, ky, r * 1.6, r, 0, 0, Math.PI * 2); ctx.stroke(); });
      }
      // bevelled seams
      ctx.fillStyle = 'rgba(50,28,12,0.55)';
      ctx.fillRect(x, y + plankH - 1.5, w, 1.5);
      ctx.fillRect(x + w - 1.5, y, 1.5, plankH);
      ctx.fillStyle = 'rgba(255,235,200,0.16)';
      ctx.fillRect(x, y, w, 1);
      // nails
      ctx.fillStyle = 'rgba(40,25,12,0.5)';
      ctx.fillRect(x + 6, y + plankH / 2, 1.5, 1.5);
      ctx.fillRect(x + w - 8, y + plankH / 2, 1.5, 1.5);
      x += w;
    }
  }
};

const drawRug = (ctx, rng, t, palette) => {
  const x = t.x - 40;
  const y = t.y - 56;
  const w = t.w + 80;
  const h = t.h + 112;
  // soft drop shadow
  ctx.fillStyle = 'rgba(30,15,10,0.28)';
  rr(ctx, x + 3, y + 5, w, h, 14);
  ctx.fill();
  ctx.fillStyle = palette.field;
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  // fringe
  ctx.strokeStyle = 'rgba(255,240,215,0.7)';
  ctx.lineWidth = 1;
  for (let fx = x + 6; fx < x + w - 4; fx += 5) {
    ctx.beginPath(); ctx.moveTo(fx, y); ctx.lineTo(fx, y - 4); ctx.moveTo(fx, y + h); ctx.lineTo(fx, y + h + 4); ctx.stroke();
  }
  // border bands
  ctx.lineWidth = 5;
  ctx.strokeStyle = palette.border;
  rr(ctx, x + 6, y + 6, w - 12, h - 12, 8);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = palette.accent;
  rr(ctx, x + 13, y + 13, w - 26, h - 26, 5);
  ctx.stroke();
  // repeating diamond motif
  ctx.fillStyle = palette.accent;
  for (let dx = x + 26; dx < x + w - 20; dx += 22) {
    [y + 20, y + h - 20].forEach((dy) => {
      ctx.beginPath();
      ctx.moveTo(dx, dy - 4); ctx.lineTo(dx + 4, dy); ctx.lineTo(dx, dy + 4); ctx.lineTo(dx - 4, dy);
      ctx.fill();
    });
  }
  // centre medallion
  ctx.strokeStyle = palette.accent;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w * 0.3, h * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1;
  // woven texture
  ctx.globalAlpha = 0.12;
  for (let wy = y + 2; wy < y + h; wy += 3) {
    ctx.fillStyle = wy % 6 < 3 ? '#000' : '#fff';
    ctx.fillRect(x + 2, wy, w - 4, 1);
  }
  ctx.globalAlpha = 1;
  speckle(ctx, rng, x, y, w, h, 220, 'rgba(255,255,255,0.18)', 'rgba(0,0,0,0.18)');
};

const drawWindow = (ctx, rng, x) => {
  const sky = ctx.createLinearGradient(0, 24, 0, 106);
  sky.addColorStop(0, '#241a5a');
  sky.addColorStop(0.55, '#7c4fb8');
  sky.addColorStop(1, '#f09ab4');
  ctx.fillStyle = sky;
  rr(ctx, x, 24, 120, 82, 6);
  ctx.fill();
  // far hills + stars
  ctx.fillStyle = '#2a2064';
  ctx.beginPath();
  ctx.moveTo(x, 106); ctx.lineTo(x, 88); ctx.quadraticCurveTo(x + 30, 74, x + 56, 90); ctx.quadraticCurveTo(x + 90, 76, x + 120, 92); ctx.lineTo(x + 120, 106);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 7; i += 1) ctx.fillRect(x + 6 + rng() * 108, 28 + rng() * 34, 1.4, 1.4);
  ctx.fillStyle = '#fde68a';
  ctx.beginPath(); ctx.arc(x + 92, 46, 6, 0, Math.PI * 2); ctx.fill();
  // glass sheen
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath(); ctx.moveTo(x + 8, 26); ctx.lineTo(x + 40, 26); ctx.lineTo(x + 18, 104); ctx.lineTo(x + 8, 104); ctx.fill();
  // frame with bevel
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#e4d9ff';
  rr(ctx, x, 24, 120, 82, 6);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(60,40,120,0.5)';
  rr(ctx, x - 3.5, 20.5, 127, 89, 8);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#e4d9ff';
  ctx.beginPath();
  ctx.moveTo(x + 60, 24); ctx.lineTo(x + 60, 106); ctx.moveTo(x, 65); ctx.lineTo(x + 120, 65);
  ctx.stroke();
  // sill
  ctx.fillStyle = '#cfc0f5';
  ctx.fillRect(x - 6, 106, 132, 6);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(x - 6, 112, 132, 2);
};

const drawShelf = (ctx, rng, x, w) => {
  // carcass with depth
  ctx.fillStyle = '#5a3d7c';
  ctx.fillRect(x - 3, 8, w + 6, 110);
  const inner = ctx.createLinearGradient(0, 12, 0, 114);
  inner.addColorStop(0, '#1f1646');
  inner.addColorStop(1, '#2f2358');
  ctx.fillStyle = inner;
  ctx.fillRect(x + 3, 14, w - 6, 98);
  const covers = ['#f472b6', '#a78bfa', '#fbbf24', '#7c5cff', '#fb7185', '#34d399', '#c4b5fd', '#60a5fa', '#f59e0b', '#e879f9'];
  [0, 1, 2].forEach((row) => {
    const shelfY = 14 + row * 33;
    let bx = x + 7;
    while (bx < x + w - 14) {
      if (rng() > 0.93) { bx += 10 + rng() * 10; continue; } // gap in the row
      const bw = 6 + Math.floor(rng() * 7);
      const bh = 18 + Math.floor(rng() * 11);
      const tilt = rng() > 0.96;
      const c = covers[Math.floor(rng() * covers.length)];
      ctx.save();
      if (tilt) { ctx.translate(bx + bw, shelfY + 28); ctx.rotate(0.22); ctx.translate(-(bx + bw), -(shelfY + 28)); }
      const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      g.addColorStop(0, shadeHex(c, 0.08));
      g.addColorStop(1, shadeHex(c, -0.12));
      ctx.fillStyle = g;
      ctx.fillRect(bx, shelfY + 28 - bh, bw, bh);
      ctx.fillStyle = 'rgba(255,240,200,0.7)';
      ctx.fillRect(bx, shelfY + 28 - bh + 4, bw, 1.2);
      ctx.fillRect(bx, shelfY + 28 - 6, bw, 1.2);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(bx + bw - 1, shelfY + 28 - bh, 1, bh);
      ctx.restore();
      bx += bw + 0.5;
    }
    ctx.fillStyle = '#7a5aa0';
    ctx.fillRect(x + 3, shelfY + 28, w - 6, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x + 3, shelfY + 33, w - 6, 3);
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 2.5, 8.5, w + 5, 109);
};

/** Wall, windows, shelves, floor and rugs. Drawn once into an offscreen canvas. */
export const drawBackdrop = (ctx) => {
  const rng = makeRng(20241);

  // Wallpaper with a subtle stripe + diamond pattern
  const wall = ctx.createLinearGradient(0, 0, 0, 160);
  wall.addColorStop(0, '#41327f');
  wall.addColorStop(1, '#5a47a3');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, ROOM_W, 160);
  for (let x = 0; x < ROOM_W; x += 24) {
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.fillRect(x, 0, 12, 160);
    ctx.fillStyle = 'rgba(200,180,255,0.07)';
    for (let y = 8; y < 116; y += 22) {
      ctx.beginPath();
      ctx.moveTo(x + 6, y - 3); ctx.lineTo(x + 9, y); ctx.lineTo(x + 6, y + 3); ctx.lineTo(x + 3, y);
      ctx.fill();
    }
  }
  // Wainscot panels with moulding
  ctx.fillStyle = '#34286b';
  ctx.fillRect(0, 118, ROOM_W, 44);
  for (let x = 12; x < ROOM_W - 40; x += 82) {
    ctx.strokeStyle = 'rgba(190,170,255,0.28)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, 126, 70, 26);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x + 2, 128, 66, 22);
  }
  ctx.fillStyle = '#8a74d6';
  ctx.fillRect(0, 115, ROOM_W, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(0, 115, ROOM_W, 1);
  ctx.fillStyle = '#2a1f58';
  ctx.fillRect(0, 158, ROOM_W, 5);

  drawFloor(ctx, rng);

  // Floor shadow under the wall and light shafts from the windows
  const shade = ctx.createLinearGradient(0, 163, 0, 215);
  shade.addColorStop(0, 'rgba(25,12,55,0.5)');
  shade.addColorStop(1, 'rgba(25,12,55,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 163, ROOM_W, 52);
  [150, 440, 730].forEach((wx) => {
    const beam = ctx.createLinearGradient(0, 163, 0, 420);
    beam.addColorStop(0, 'rgba(255,215,170,0.22)');
    beam.addColorStop(1, 'rgba(255,215,170,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(wx + 10, 163); ctx.lineTo(wx + 110, 163); ctx.lineTo(wx + 190, 420); ctx.lineTo(wx + 60, 420);
    ctx.fill();
  });

  // Rugs under tables
  const palettes = [
    { field: '#7b3f6f', border: '#d8a24a', accent: '#f5d68a' },
    { field: '#3f3a86', border: '#c7a3f0', accent: '#e9d8ff' },
    { field: '#2f6b6a', border: '#e0b45c', accent: '#f6e2a8' },
  ];
  TABLES.forEach((t, i) => drawRug(ctx, rng, t, palettes[i % palettes.length]));

  [150, 440, 730].forEach((x) => drawWindow(ctx, rng, x));
  [[16, 120], [296, 128], [576, 128], [866, 118]].forEach(([x, w]) => drawShelf(ctx, rng, x, w));

  // Fine floor grain over everything static
  speckle(ctx, rng, 0, 163, ROOM_W, ROOM_H - 163, 2600, 'rgba(255,235,200,0.12)', 'rgba(40,20,5,0.14)');
};

/** Vignette and film grain drawn over the finished frame (cheap: one pre-rendered canvas). */
export const makeOverlay = (width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const v = ctx.createRadialGradient(width / 2, height * 0.55, height * 0.35, width / 2, height * 0.55, height * 0.95);
  v.addColorStop(0, 'rgba(20,10,50,0)');
  v.addColorStop(1, 'rgba(20,10,50,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, width, height);
  const rng = makeRng(7);
  for (let i = 0; i < 5000; i += 1) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(rng() * width, rng() * height, 1, 1);
  }
  return canvas;
};

const drawPlant = (ctx, p) => {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b4694b';
  rr(ctx, p.x - 13, p.y - 4, 26, 18, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(p.x + 4, p.y - 4, 9, 18);
  ctx.fillStyle = 'rgba(255,220,190,0.35)';
  ctx.fillRect(p.x - 12, p.y - 3, 4, 16);
  ctx.fillStyle = '#5a3a28';
  ctx.fillRect(p.x - 14, p.y - 6, 28, 4);
  ctx.fillStyle = '#2f9e6e';
  [[-12, -22, -0.7], [0, -34, 0], [12, -22, 0.7], [-6, -16, -0.3], [7, -16, 0.3]].forEach(([dx, dy, rot]) => {
    ctx.save();
    ctx.translate(p.x + dx, p.y + dy + 14);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, -10, 6, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,70,45,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 4); ctx.lineTo(0, -24);
    ctx.stroke();
    ctx.restore();
  });
};

const drawTable = (ctx, t, occupiedSeatIds, time) => {
  // cast shadow + legs + front apron
  ctx.fillStyle = 'rgba(25,10,5,0.32)';
  rr(ctx, t.x + 6, t.y + 16, t.w, t.h, 10);
  ctx.fill();
  ctx.fillStyle = '#6b4128';
  [t.x + 10, t.x + t.w - 22].forEach((lx) => ctx.fillRect(lx, t.y + t.h, 12, 14));
  ctx.fillStyle = '#7c4c2e';
  rr(ctx, t.x, t.y + 8, t.w, t.h, 10);
  ctx.fill();
  // top with plank grain
  const top = ctx.createLinearGradient(0, t.y, 0, t.y + t.h);
  top.addColorStop(0, '#d29a68');
  top.addColorStop(1, '#b8804f');
  ctx.fillStyle = top;
  rr(ctx, t.x, t.y, t.w, t.h, 10);
  ctx.fill();
  ctx.save();
  rr(ctx, t.x, t.y, t.w, t.h, 10);
  ctx.clip();
  for (let gy = t.y + 6; gy < t.y + t.h; gy += 9) {
    ctx.strokeStyle = 'rgba(70,35,15,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(t.x, gy);
    ctx.bezierCurveTo(t.x + t.w * 0.3, gy + 2, t.x + t.w * 0.6, gy - 2, t.x + t.w, gy + 1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,230,190,0.14)';
    ctx.beginPath();
    ctx.moveTo(t.x, gy + 3);
    ctx.bezierCurveTo(t.x + t.w * 0.35, gy + 5, t.x + t.w * 0.65, gy + 1, t.x + t.w, gy + 4);
    ctx.stroke();
  }
  // soft light sheen
  const sheen = ctx.createLinearGradient(t.x, t.y, t.x + t.w, t.y + t.h);
  sheen.addColorStop(0, 'rgba(255,240,210,0.22)');
  sheen.addColorStop(0.5, 'rgba(255,240,210,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(t.x, t.y, t.w, t.h);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,235,205,0.55)';
  ctx.lineWidth = 1.5;
  rr(ctx, t.x + 1, t.y + 1, t.w - 2, t.h - 2, 9);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60,30,12,0.5)';
  ctx.lineWidth = 1;
  rr(ctx, t.x, t.y, t.w, t.h, 10);
  ctx.stroke();
  // Table lamp in the middle
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(t.cx - 7, t.cy - 2);
  ctx.lineTo(t.cx + 7, t.cy - 2);
  ctx.lineTo(t.cx + 4, t.cy - 12);
  ctx.lineTo(t.cx - 4, t.cy - 12);
  ctx.fill();
  ctx.fillStyle = '#6b4a8a';
  ctx.fillRect(t.cx - 1.5, t.cy - 2, 3, 8);
  // Open books in front of occupied seats
  SEATS.filter((s) => s.tableId === t.id && occupiedSeatIds.has(s.id)).forEach((s) => {
    const by = s.facing === 'down' ? t.y + 16 : t.y + t.h - 26;
    ctx.fillStyle = '#fff8ee';
    rr(ctx, s.x - 14, by, 28, 16, 2);
    ctx.fill();
    ctx.strokeStyle = '#c9b8ff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(s.x, by);
    ctx.lineTo(s.x, by + 16);
    ctx.stroke();
    // A mug with a wisp of steam
    const mx = s.x + 26;
    ctx.fillStyle = '#ec4899';
    rr(ctx, mx - 5, by + 4, 10, 10, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.5;
    [0, 1].forEach((i) => {
      const phase = time * 1.6 + i * 2 + s.x;
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(phase);
      ctx.beginPath();
      ctx.moveTo(mx - 2 + i * 4, by + 2);
      ctx.bezierCurveTo(mx - 5 + i * 4 + Math.sin(phase) * 3, by - 3, mx + i * 4 - Math.sin(phase) * 3, by - 7, mx - 1 + i * 4, by - 11);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  });
};

const drawChair = (ctx, s) => {
  ctx.fillStyle = 'rgba(20,8,4,0.3)';
  ctx.beginPath();
  ctx.ellipse(s.x + 2, s.y + 13, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // legs
  ctx.fillStyle = '#4a2c1a';
  [-10, 8].forEach((dx) => ctx.fillRect(s.x + dx, s.y + 6, 3, 8));
  // seat cushion
  const seat = ctx.createLinearGradient(0, s.y - 8, 0, s.y + 12);
  seat.addColorStop(0, '#8f73ff');
  seat.addColorStop(1, '#5a38e0');
  ctx.fillStyle = seat;
  rr(ctx, s.x - 13, s.y - 8, 26, 20, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(25,10,80,0.6)';
  ctx.lineWidth = 1.2;
  rr(ctx, s.x - 13, s.y - 8, 26, 20, 7);
  ctx.stroke();
  // button tufts
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  [-5, 5].forEach((dx) => ctx.fillRect(s.x + dx - 1, s.y + 1, 2, 2));
  // wooden back rest
  const backY = s.facing === 'down' ? s.y - 17 : s.y + 7;
  ctx.fillStyle = '#6b4128';
  rr(ctx, s.x - 13, backY, 26, 9, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,225,190,0.35)';
  ctx.fillRect(s.x - 10, backY + 1.5, 20, 1.5);
};

const drawLamp = (ctx, x, y) => {
  const glow = ctx.createRadialGradient(x, y - 40, 4, x, y - 40, 120);
  glow.addColorStop(0, 'rgba(255,214,150,0.35)');
  glow.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 130, y - 170, 260, 260);
  ctx.fillStyle = '#6b4a8a';
  ctx.fillRect(x - 2, y - 56, 4, 58);
  ctx.fillRect(x - 10, y, 20, 5);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(x - 16, y - 52);
  ctx.lineTo(x + 16, y - 52);
  ctx.lineTo(x + 10, y - 76);
  ctx.lineTo(x - 10, y - 76);
  ctx.fill();
};

export const drawProps = (ctx, occupiedSeatIds, time = 0) => {
  // Returns drawables with a depth key so characters can interleave correctly.
  const items = [];
  PLANTS.forEach((p) => items.push({ depth: p.y + 14, draw: () => drawPlant(ctx, p) }));
  items.push({ depth: 180, draw: () => drawLamp(ctx, 30, 172) });
  items.push({ depth: 180, draw: () => drawLamp(ctx, 970, 172) });
  TABLES.forEach((t) => items.push({ depth: t.y + t.h, draw: () => drawTable(ctx, t, occupiedSeatIds, time) }));
  SEATS.forEach((s) => items.push({ depth: s.y - 1, draw: () => drawChair(ctx, s) }));
  return items;
};

const darken = (hex, amount) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v * (1 - amount))));
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
};

/** A procedurally drawn person. (x, y) is where their feet touch the floor. */
export const CHAR_SCALE = 1.45;

export const drawCharacter = (ctx, c) => {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(CHAR_SCALE, CHAR_SCALE);
  ctx.translate(-c.x, -c.y);
  const { x, y, facing, pose, phase, look } = c;
  const walking = pose === 'walk';
  const sitting = pose === 'sit';
  const swing = walking ? Math.sin(phase) : 0;
  const bob = walking ? Math.abs(Math.cos(phase)) * -2 : 0;
  const breathe = !walking && !c.reduceMotion ? Math.sin(c.time * 2 + x) * 0.6 : 0;
  const by = y + bob;

  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const sideView = facing === 'left' || facing === 'right';
  const dir = facing === 'left' ? -1 : 1;
  const legColor = '#2b2350';
  const torsoTop = by - (sitting ? 30 : 38);

  if (!sitting) {
    // Legs
    ctx.fillStyle = legColor;
    if (sideView) {
      ctx.fillRect(x - 3 + swing * 5, by - 16, 6, 16);
      ctx.fillRect(x - 3 - swing * 5, by - 16, 6, 16);
    } else {
      ctx.fillRect(x - 7, by - 16 + (swing > 0 ? -swing * 3 : 0), 6, 16);
      ctx.fillRect(x + 1, by - 16 + (swing < 0 ? swing * 3 : 0), 6, 16);
    }
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - (sideView ? 4 : 7), by - 3, sideView ? 9 : 6, 3);
    if (!sideView) ctx.fillRect(x + 1, by - 3, 6, 3);
  }

  // Arms (behind torso when side view)
  const armColor = darken(look.shirt, 0.12);
  const drawArms = () => {
    ctx.fillStyle = armColor;
    if (sitting) {
      const ay = facing === 'down' ? torsoTop + 12 : torsoTop + 8;
      ctx.fillRect(x - 13, ay, 5, 11);
      ctx.fillRect(x + 8, ay, 5, 11);
      ctx.fillStyle = look.skin;
      ctx.fillRect(x - 12, ay + 10, 4, 3);
      ctx.fillRect(x + 8, ay + 10, 4, 3);
    } else if (sideView) {
      ctx.fillRect(x - 2 - swing * 5, torsoTop + 4, 5, 14);
    } else {
      ctx.fillRect(x - 13, torsoTop + 4 + swing * 2, 5, 14);
      ctx.fillRect(x + 8, torsoTop + 4 - swing * 2, 5, 14);
    }
  };
  if (sideView) drawArms();

  // Torso
  const shirt = ctx.createLinearGradient(x - 9, 0, x + 9, 0);
  shirt.addColorStop(0, shadeHex(look.shirt, 0.07));
  shirt.addColorStop(1, shadeHex(look.shirt, -0.14));
  ctx.fillStyle = shirt;
  rr(ctx, x - 9, torsoTop + breathe, 18, 24, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,10,50,0.7)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // collar + fold line for a bit of fabric detail
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x - 3, torsoTop + breathe + 1, 6, 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.moveTo(x - 4, torsoTop + breathe + 12);
  ctx.lineTo(x + 5, torsoTop + breathe + 15);
  ctx.stroke();
  if (!sideView) drawArms();

  // Head
  const headY = torsoTop - 8 + breathe;
  if (look.longHair && facing !== 'down') {
    ctx.fillStyle = look.hair;
    rr(ctx, x - 9, headY - 6, 18, 24, 8);
    ctx.fill();
  }
  ctx.fillStyle = look.skin;
  ctx.beginPath();
  ctx.arc(x, headY, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,10,50,0.7)';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (facing !== 'up') {
    ctx.fillStyle = 'rgba(244,114,182,0.35)';
    ctx.beginPath();
    ctx.arc(x - 5, headY + 4, 2, 0, Math.PI * 2);
    ctx.arc(x + 5, headY + 4, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = look.hair;
  if (facing === 'up') {
    ctx.beginPath();
    ctx.arc(x, headY, 9.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(x, headY - 1, 9.5, Math.PI, Math.PI * 2);
    ctx.fill();
    if (sideView) {
      ctx.beginPath();
      ctx.arc(x - dir * 3, headY, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    if (look.longHair && facing === 'down') {
      ctx.fillRect(x - 10, headY - 2, 3, 14);
      ctx.fillRect(x + 7, headY - 2, 3, 14);
    }
    ctx.fillStyle = '#1b1636';
    if (sideView) {
      ctx.fillRect(x + dir * 4, headY, 2, 2.5);
    } else {
      ctx.fillRect(x - 4, headY + 1, 2, 2.5);
      ctx.fillRect(x + 2, headY + 1, 2, 2.5);
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(x - 3, headY - 7, 4, 1.6, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

export const drawNameTag = (ctx, x, y, name, { isSelf, isHost, paused }) => {
  const label = `${isHost ? '★ ' : ''}${name}${paused ? ' · break' : ''}`;
  ctx.font = '600 12px "Plus Jakarta Sans Variable", system-ui, sans-serif';
  const w = ctx.measureText(label).width + 14;
  ctx.fillStyle = isSelf ? 'rgba(109,74,255,0.95)' : 'rgba(27,22,54,0.78)';
  rr(ctx, x - w / 2, y - 66 * CHAR_SCALE - 4, w, 18, 9);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 66 * CHAR_SCALE + 5);
};

export const drawBubble = (ctx, x, y, text) => {
  const clipped = text.length > 34 ? `${text.slice(0, 33)}…` : text;
  ctx.font = '500 13px "Plus Jakarta Sans Variable", system-ui, sans-serif';
  const w = Math.min(220, ctx.measureText(clipped).width + 20);
  const top = y - 66 * CHAR_SCALE - 40;
  ctx.fillStyle = '#fff';
  rr(ctx, x - w / 2, top, w, 26, 12);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 6, top + 25);
  ctx.lineTo(x, top + 34);
  ctx.lineTo(x + 6, top + 25);
  ctx.fill();
  ctx.fillStyle = '#1b1636';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(clipped, x, top + 13.5, 200);
};

export const drawHud = (ctx, label, paused) => {
  // Wall plaque with the shared timer
  ctx.fillStyle = 'rgba(27,22,54,0.7)';
  rr(ctx, ROOM_W / 2 - 92, 126, 184, 30, 15);
  ctx.fill();
  ctx.fillStyle = paused ? '#fbbf24' : '#c4b5fd';
  ctx.font = '700 14px "Plus Jakarta Sans Variable", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${paused ? 'Paused' : 'Focused'} ${label}`, ROOM_W / 2, 141.5);
};

/** The library cat. (x, y) is where its paws touch the floor. */
export const drawCat = (ctx, cat, time) => {
  const { x, y, facing, moving, napping } = cat;
  const dir = facing === 'left' ? -1 : 1;
  const stride = moving ? Math.sin(time * 14) * 2 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const fur = '#b9a6e8';
  const dark = '#8a73c9';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  if (napping) {
    ctx.fillStyle = fur;
    ctx.beginPath();
    ctx.ellipse(0, -6, 13, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(-9, -7, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '700 12px "Plus Jakarta Sans Variable", system-ui, sans-serif';
    ctx.textAlign = 'left';
    const rise = (time * 14) % 22;
    ctx.globalAlpha = 1 - rise / 22;
    ctx.fillText('z', x + 8 + rise * 0.3, y - 20 - rise);
    ctx.globalAlpha = 1;
    return;
  }
  // tail
  ctx.strokeStyle = dark;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -9);
  ctx.quadraticCurveTo(-20, -14 + Math.sin(time * 3) * 5, -16, -24 + Math.sin(time * 3) * 4);
  ctx.stroke();
  // legs
  ctx.fillStyle = dark;
  ctx.fillRect(-8 + stride, -5, 3.5, 5);
  ctx.fillRect(4 - stride, -5, 3.5, 5);
  // body + head
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.ellipse(-1, -10, 11, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(10, -15, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6, -19); ctx.lineTo(7, -26); ctx.lineTo(11, -20);
  ctx.moveTo(11, -20); ctx.lineTo(15, -26); ctx.lineTo(16, -18);
  ctx.fill();
  ctx.fillStyle = '#1b1636';
  ctx.fillRect(12, -16, 1.8, 2.4);
  ctx.restore();
};

export const EMOTE_GLYPHS = { wave: '👋', coffee: '☕', idea: '💡', sleepy: '😴', cheer: '🎉' };

/** A small emoji that floats up from a character and fades. `age` is 0..1. */
export const drawEmote = (ctx, x, y, glyph, age) => {
  ctx.globalAlpha = Math.max(0, 1 - Math.max(0, age - 0.6) / 0.4);
  ctx.font = '26px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const wobble = Math.sin(age * 14) * 4;
  ctx.fillText(glyph, x + wobble, y - 66 * CHAR_SCALE - 26 - age * 30);
  ctx.globalAlpha = 1;
};

/** Slow dust motes catching the window light. */
export const drawMotes = (ctx, time) => {
  ctx.fillStyle = 'rgba(255,238,200,0.5)';
  for (let i = 0; i < 26; i += 1) {
    const bx = (i * 137) % ROOM_W;
    const by = 170 + ((i * 89) % 380);
    const x = bx + Math.sin(time * 0.3 + i) * 18;
    const y = by + ((time * (4 + (i % 5)) + i * 40) % 40) - 20;
    ctx.globalAlpha = 0.25 + 0.25 * Math.sin(time + i * 1.7);
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + (i % 3) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};
