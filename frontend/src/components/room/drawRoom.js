import { PLANTS, ROOM_H, ROOM_W, SEATS, TABLES } from '../../lib/roomScene';

const rr = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};

/** Wall, windows, shelves, floor and rugs. Drawn once into an offscreen canvas. */
export const drawBackdrop = (ctx) => {
  // Wall
  const wall = ctx.createLinearGradient(0, 0, 0, 160);
  wall.addColorStop(0, '#4a3a8c');
  wall.addColorStop(1, '#5d4aa6');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, ROOM_W, 160);
  // Wainscot
  ctx.fillStyle = '#3d2f78';
  ctx.fillRect(0, 118, ROOM_W, 42);
  ctx.fillStyle = '#7d68c9';
  ctx.fillRect(0, 116, ROOM_W, 4);

  // Floor: warm planks
  ctx.fillStyle = '#b98a5e';
  ctx.fillRect(0, 160, ROOM_W, ROOM_H - 160);
  for (let y = 160; y < ROOM_H; y += 26) {
    ctx.fillStyle = (y / 26) % 2 ? 'rgba(90,50,20,0.07)' : 'rgba(255,230,190,0.06)';
    ctx.fillRect(0, y, ROOM_W, 26);
    ctx.fillStyle = 'rgba(70,40,15,0.18)';
    ctx.fillRect(0, y, ROOM_W, 1);
    for (let x = ((y / 26) % 3) * 90 + 40; x < ROOM_W; x += 270) {
      ctx.fillRect(x, y, 1, 26);
    }
  }
  const shade = ctx.createLinearGradient(0, 160, 0, 200);
  shade.addColorStop(0, 'rgba(30,15,60,0.35)');
  shade.addColorStop(1, 'rgba(30,15,60,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 160, ROOM_W, 40);

  // Rugs under tables
  TABLES.forEach((t, i) => {
    ctx.fillStyle = i % 2 ? 'rgba(124,92,255,0.34)' : 'rgba(168,85,247,0.28)';
    rr(ctx, t.x - 36, t.y - 52, t.w + 72, t.h + 104, 26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    rr(ctx, t.x - 30, t.y - 46, t.w + 60, t.h + 92, 22);
    ctx.stroke();
  });

  // Windows with a dusk sky
  [150, 440, 730].forEach((x) => {
    const sky = ctx.createLinearGradient(0, 24, 0, 104);
    sky.addColorStop(0, '#2a2060');
    sky.addColorStop(1, '#e58bb0');
    ctx.fillStyle = sky;
    rr(ctx, x, 24, 120, 82, 8);
    ctx.fill();
    ctx.strokeStyle = '#d9ccff';
    ctx.lineWidth = 6;
    rr(ctx, x, 24, 120, 82, 8);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 60, 24);
    ctx.lineTo(x + 60, 106);
    ctx.moveTo(x, 65);
    ctx.lineTo(x + 120, 65);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    [[16, 36], [86, 46], [40, 52]].forEach(([dx, dy]) => ctx.fillRect(x + dx, 24 + dy - 10, 2, 2));
  });

  // Bookshelves between the windows and on the edges
  [[16, 120], [296, 128], [576, 128], [866, 118]].forEach(([x, w]) => {
    ctx.fillStyle = '#6b4a8a';
    ctx.fillRect(x, 10, w, 106);
    ctx.fillStyle = '#2f2358';
    ctx.fillRect(x + 4, 14, w - 8, 98);
    const colors = ['#f472b6', '#a78bfa', '#fbbf24', '#7c5cff', '#fb7185', '#34d399', '#c4b5fd', '#60a5fa'];
    [0, 1, 2].forEach((row) => {
      const shelfY = 14 + row * 33;
      let bx = x + 8;
      let i = row * 3;
      while (bx < x + w - 14) {
        const bw = 7 + ((i * 5) % 6);
        const bh = 20 + ((i * 7) % 9);
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(bx, shelfY + 28 - bh, bw, bh);
        bx += bw + 1;
        i += 1;
      }
      ctx.fillStyle = '#6b4a8a';
      ctx.fillRect(x + 4, shelfY + 28, w - 8, 5);
    });
  });
};

const drawPlant = (ctx, p) => {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a8654a';
  rr(ctx, p.x - 13, p.y - 4, 26, 18, 4);
  ctx.fill();
  ctx.fillStyle = '#2f9e6e';
  [[-12, -22, -0.7], [0, -34, 0], [12, -22, 0.7], [-6, -16, -0.3], [7, -16, 0.3]].forEach(([dx, dy, rot]) => {
    ctx.save();
    ctx.translate(p.x + dx, p.y + dy + 14);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, -10, 6, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
};

const drawTable = (ctx, t, occupiedSeatIds, time) => {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  rr(ctx, t.x + 4, t.y + 12, t.w, t.h, 10);
  ctx.fill();
  ctx.fillStyle = '#8d5a3b';
  rr(ctx, t.x, t.y + 8, t.w, t.h, 10);
  ctx.fill();
  ctx.fillStyle = '#c28a5c';
  rr(ctx, t.x, t.y, t.w, t.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,235,210,0.35)';
  ctx.lineWidth = 2;
  rr(ctx, t.x + 3, t.y + 3, t.w - 6, t.h - 6, 8);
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
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 12, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6d4aff';
  rr(ctx, s.x - 13, s.y - 8, 26, 20, 7);
  ctx.fill();
  ctx.fillStyle = '#8b6dff';
  const backY = s.facing === 'down' ? s.y - 16 : s.y + 6;
  rr(ctx, s.x - 12, backY, 24, 8, 4);
  ctx.fill();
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
  ctx.fillStyle = look.shirt;
  rr(ctx, x - 9, torsoTop + breathe, 18, sitting ? 24 : 24, 6);
  ctx.fill();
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
