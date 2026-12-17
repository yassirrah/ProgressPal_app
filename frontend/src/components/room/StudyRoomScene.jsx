import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { putSessionRoomPresence } from '../../lib/api';
import { subscribeRoomStream } from '../../lib/roomStream';
import {
  ROOM_H, ROOM_W, SEATS, SPAWN, WALK_SPEED,
  EMOTES, EMOTE_KEYS, EMOTE_LABELS, appearanceFor, clampToFloor, facingFromVector, findPath, moveWithCollision, seatAtPoint, seatById,
} from '../../lib/roomScene';
import {
  EMOTE_GLYPHS, PX_H, PX_W, drawBackdrop, makeOverlay, drawBubble, drawCat, drawCharacter, drawEmote, drawHud, drawMotes, drawNameTag, drawProps,
} from './drawRoom';

const PRESENCE_INTERVAL_MS = 800;
const EMOTE_MS = 4000;
const CAT_SPOTS = [{ x: 500, y: 300 }, { x: 410, y: 450 }, { x: 590, y: 450 }, { x: 80, y: 450 }, { x: 920, y: 450 }, { x: 500, y: 540 }, { x: 340, y: 580 }, { x: 660, y: 580 }];
const BUBBLE_MS = 7000;
const KEY_DIRS = {
  ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
  ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
  ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
  ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
};

const prefersReducedMotion = () => typeof window !== 'undefined'
  && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * 2D library room. Everyone in the session appears as a small character that can walk
 * around (click the floor, or WASD / arrow keys) and sit in a free chair (click it).
 * Positions are shared through a ~1s presence heartbeat and smoothed locally.
 */
const StudyRoomScene = ({
  userId, username, sessionId, hostId, messages, elapsedLabel, paused, onSeatChange,
}) => {
  const canvasRef = useRef(null);
  const backdropRef = useRef(null);
  const selfRef = useRef({
    x: SPAWN.x, y: SPAWN.y, facing: 'up', pose: 'idle', seatId: null,
    target: null, path: [], wantSeat: null, phase: 0, stuck: 0,
  });
  const remotesRef = useRef(new Map());
  const flushPresenceRef = useRef(null);
  const emoteRef = useRef({ glyph: null, until: 0, pending: null });
  const catRef = useRef({
    x: 880, y: 360, path: [], facing: 'left', napping: false, nextAt: 0, bubbleUntil: 0,
  });
  const keysRef = useRef(new Set());
  const labelRef = useRef({ elapsedLabel, paused });
  const messagesRef = useRef(messages);
  const [announce, setAnnounce] = useState('Standing near the door.');

  useEffect(() => {
    labelRef.current = { elapsedLabel, paused };
  }, [elapsedLabel, paused]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const toRoomPoint = useCallback((event) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * ROOM_W,
      y: ((event.clientY - rect.top) / rect.height) * ROOM_H,
    };
  }, []);

  const takenSeatIds = useCallback(() => {
    const taken = new Set();
    remotesRef.current.forEach((remote) => {
      if (remote.seatId) taken.add(remote.seatId);
    });
    return taken;
  }, []);

  const standUp = useCallback(() => {
    const me = selfRef.current;
    const seat = seatById(me.seatId);
    if (!seat) return;
    me.x = seat.stand.x;
    me.y = seat.stand.y;
    me.seatId = null;
    me.pose = 'idle';
    onSeatChange?.(null);
    setAnnounce('Standing up.');
  }, [onSeatChange]);

  const goTo = useCallback((dest) => {
    const me = selfRef.current;
    me.target = dest;
    me.path = findPath(me, dest);
    if (!me.path.length) { me.target = null; me.wantSeat = null; }
  }, []);

  const handlePointer = useCallback((event) => {
    const me = selfRef.current;
    const point = toRoomPoint(event);
    const cat = catRef.current;
    if (Math.hypot(cat.x - point.x, cat.y - 10 - point.y) < 30) {
      cat.bubbleUntil = Date.now() + 2500;
      cat.napping = false;
      return;
    }
    const seat = seatAtPoint(point.x, point.y, takenSeatIds());
    if (seat && seat.id !== me.seatId) {
      if (me.seatId) standUp();
      me.wantSeat = seat;
      goTo({ x: seat.stand.x, y: seat.stand.y });
      return;
    }
    if (me.seatId) standUp();
    me.wantSeat = null;
    goTo(clampToFloor(point.x, point.y));
  }, [goTo, standUp, takenSeatIds, toRoomPoint]);

  const sendEmote = useCallback((name) => {
    if (!EMOTES.includes(name)) return;
    emoteRef.current = { glyph: EMOTE_GLYPHS[name], until: Date.now() + EMOTE_MS, pending: name };
    setAnnounce(`${EMOTE_LABELS[name]}!`);
    void flushPresenceRef.current?.(); // push it now instead of waiting for the next heartbeat
  }, []);

  const handleKeyDown = useCallback((event) => {
    if (EMOTE_KEYS[event.key]) {
      sendEmote(EMOTE_KEYS[event.key]);
      return;
    }
    if (KEY_DIRS[event.key]) {
      event.preventDefault();
      keysRef.current.add(event.key);
      const me = selfRef.current;
      me.target = null;
      me.path = [];
      me.wantSeat = null;
      if (me.seatId) standUp();
    } else if (event.key === 'e' || event.key === 'E' || event.key === 'Escape') {
      if (selfRef.current.seatId) standUp();
    }
  }, [sendEmote, standUp]);

  const handleKeyUp = useCallback((event) => {
    keysRef.current.delete(event.key);
  }, []);

  const applyPresence = useCallback((list) => {
    const seen = new Set();
    list.forEach((p) => {
      if (String(p.userId) === String(userId)) return;
      seen.add(p.userId);
      const existing = remotesRef.current.get(p.userId);
      if (existing) {
        Object.assign(existing, {
          tx: p.x, ty: p.y, facing: p.facing, pose: p.pose, seatId: p.seatId, name: p.username,
        });
        if (p.emoteAt && p.emoteAt !== existing.emoteAt) {
          existing.emoteAt = p.emoteAt;
          existing.emote = p.emote;
          existing.emoteUntil = Date.now() + EMOTE_MS;
        }
      } else {
        remotesRef.current.set(p.userId, {
          id: p.userId, name: p.username, x: p.x, y: p.y, tx: p.x, ty: p.y,
          facing: p.facing, pose: p.pose, seatId: p.seatId, phase: 0, look: appearanceFor(p.userId),
          // Remember what was already showing so joining doesn't replay an old emote.
          emoteAt: p.emoteAt, emote: null, emoteUntil: 0,
        });
      }
    });
    [...remotesRef.current.keys()].forEach((id) => {
      if (!seen.has(id)) remotesRef.current.delete(id);
    });
  }, [userId]);

  // Presence heartbeat: send my state (the reply also carries everyone else's).
  useEffect(() => {
    if (!userId || !sessionId) return undefined;
    let cancelled = false;
    let inFlight = false;

    const tick = async () => {
      if (inFlight || document.visibilityState !== 'visible') return;
      inFlight = true;
      const me = selfRef.current;
      try {
        const list = await putSessionRoomPresence(userId, sessionId, {
          x: Math.round(me.x * 10) / 10,
          y: Math.round(me.y * 10) / 10,
          facing: me.facing,
          pose: me.pose,
          seatId: me.seatId,
          emote: emoteRef.current.pending,
        }, { initiator: 'StudyRoomScene:presence' });
        if (cancelled) return;
        emoteRef.current.pending = null;
        applyPresence(list);
      } catch {
        // A dropped heartbeat is fine; the room page surfaces real load errors itself.
      } finally {
        inFlight = false;
      }
    };

    flushPresenceRef.current = tick;
    void tick();
    const id = window.setInterval(tick, PRESENCE_INTERVAL_MS);
    return () => {
      cancelled = true;
      flushPresenceRef.current = null;
      window.clearInterval(id);
    };
  }, [applyPresence, sessionId, userId]);

  // Push channel: everyone else's movement and emotes arrive instantly instead of on the next poll.
  useEffect(() => {
    if (!userId || !sessionId) return undefined;
    return subscribeRoomStream(sessionId, userId, {
      onPresence: applyPresence,
      onCheer: ({ username: from, hostId: cheered }) => {
        // A friend cheered the host: show the cheer emote over the host's character.
        const until = Date.now() + EMOTE_MS;
        if (String(cheered) === String(userId)) {
          emoteRef.current = { ...emoteRef.current, glyph: EMOTE_GLYPHS.cheer, until };
          setAnnounce(`${from} is cheering you on!`);
        } else {
          const host = remotesRef.current.get(cheered);
          if (host) Object.assign(host, { emote: 'cheer', emoteUntil: until });
          setAnnounce(`${from} cheered the host`);
        }
      },
    });
  }, [applyPresence, sessionId, userId]);

  // Render + movement loop.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const reduceMotion = prefersReducedMotion();
    const myLook = appearanceFor(userId);

    const backdrop = document.createElement('canvas');
    backdrop.width = PX_W;
    backdrop.height = PX_H;
    drawBackdrop(backdrop.getContext('2d'));
    backdropRef.current = backdrop;
    // Pixel layer: the room, furniture and people are drawn here at 1/2 resolution, then scaled up crisp.
    const low = document.createElement('canvas');
    low.width = PX_W;
    low.height = PX_H;
    const lowCtx = low.getContext('2d');
    const overlay = makeOverlay(ROOM_W, ROOM_H);

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const width = canvas.clientWidth || ROOM_W;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round((width * ROOM_H / ROOM_W) * dpr);
    };
    resize();
    window.addEventListener('resize', resize);

    let raf = 0;
    let last = performance.now();

    const frame = (now) => {
      // Generous clamp: on slow machines the avatar should still cross the room in real time.
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const me = selfRef.current;

      // --- my movement ---
      let dx = 0;
      let dy = 0;
      let maxStep = Infinity;
      keysRef.current.forEach((key) => {
        const dir = KEY_DIRS[key];
        if (dir) { dx += dir[0]; dy += dir[1]; }
      });
      if (!dx && !dy && me.target) {
        const waypoint = me.path[0] || me.target;
        const vx = waypoint.x - me.x;
        const vy = waypoint.y - me.y;
        const dist = Math.hypot(vx, vy);
        if (dist < 3 && me.path.length > 1) {
          me.path.shift();
        } else if (dist < 3) {
          me.target = null;
          me.path = [];
          if (me.wantSeat) {
            const seat = me.wantSeat;
            me.wantSeat = null;
            if (!takenSeatIds().has(seat.id)) {
              me.x = seat.x; me.y = seat.y; me.seatId = seat.id;
              me.facing = seat.facing; me.pose = 'sit';
              onSeatChange?.(seat.id);
              setAnnounce('Sitting down to study.');
            }
          }
        } else {
          dx = vx / dist;
          dy = vy / dist;
          maxStep = dist; // never overshoot the waypoint on a long frame
        }
      }
      if (me.pose !== 'sit') {
        if (dx || dy) {
          const len = Math.hypot(dx, dy) || 1;
          const step = Math.min(WALK_SPEED * dt, maxStep);
          const next = moveWithCollision(me, (dx / len) * step, (dy / len) * step);
          const moved = Math.hypot(next.x - me.x, next.y - me.y);
          me.stuck = moved < step * 0.2 ? me.stuck + dt : 0;
          if (me.stuck > 0.5) { me.target = null; me.path = []; me.wantSeat = null; me.stuck = 0; }
          me.x = next.x; me.y = next.y;
          me.facing = facingFromVector(dx, dy, me.facing);
          me.pose = 'walk';
          me.phase += dt * 11;
        } else {
          me.pose = 'idle';
        }
      }

      // --- remote smoothing ---
      remotesRef.current.forEach((r) => {
        const k = 1 - Math.exp(-dt * 7);
        const px = r.x; const py = r.y;
        r.x += (r.tx - r.x) * k;
        r.y += (r.ty - r.y) * k;
        const speed = Math.hypot(r.x - px, r.y - py) / Math.max(dt, 0.001);
        r.moving = speed > 12 && r.pose !== 'sit';
        if (r.moving) r.phase += dt * 11;
      });

      // --- the library cat (local decoration) ---
      const cat = catRef.current;
      const nowMs = Date.now();
      if (cat.path.length) {
        const wp = cat.path[0];
        const cx = wp.x - cat.x;
        const cy = wp.y - cat.y;
        const d = Math.hypot(cx, cy);
        if (d < 3) cat.path.shift();
        else {
          cat.x += (cx / d) * 55 * dt;
          cat.y += (cy / d) * 55 * dt;
          if (Math.abs(cx) > 1) cat.facing = cx > 0 ? 'right' : 'left';
        }
        if (!cat.path.length) cat.nextAt = nowMs + 4000 + Math.random() * 6000;
      } else if (nowMs > cat.nextAt) {
        const spot = CAT_SPOTS[Math.floor(Math.random() * CAT_SPOTS.length)];
        cat.path = findPath(cat, spot);
        cat.napping = !reduceMotion && Math.random() < 0.4;
        cat.nextAt = nowMs + 8000;
      }

      // --- draw ---
      const scale = canvas.width / ROOM_W;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      lowCtx.drawImage(backdropRef.current, 0, 0);

      const occupied = new Set();
      if (me.seatId) occupied.add(me.seatId);
      remotesRef.current.forEach((r) => { if (r.seatId && r.pose === 'sit') occupied.add(r.seatId); });

      const time = now / 1000;
      const bubbles = new Map();
      const cutoff = Date.now() - BUBBLE_MS;
      (messagesRef.current || []).forEach((m) => {
        const created = Date.parse(m.createdAt);
        const sender = String(m.senderId ?? m.userId ?? m.authorId ?? '');
        if (sender && created >= cutoff) bubbles.set(sender, m.content);
      });

      const items = drawProps(lowCtx, occupied, time);
      items.push({ depth: cat.y, draw: () => drawCat(lowCtx, { ...cat, moving: cat.path.length > 0, napping: cat.napping && !cat.path.length }, time) });
      const people = [{
        id: String(userId), x: me.x, y: me.y, facing: me.facing, pose: me.pose, phase: me.phase,
        look: myLook, name: username || 'You', self: true,
      }];
      remotesRef.current.forEach((r) => people.push({
        id: String(r.id), x: r.x, y: r.y, facing: r.facing,
        pose: r.moving ? 'walk' : r.pose, phase: r.phase, look: r.look, name: r.name || 'Guest',
        emoteState: r.emote && r.emoteUntil ? { glyph: EMOTE_GLYPHS[r.emote], until: r.emoteUntil } : null,
      }));
      people.forEach((p) => items.push({
        depth: p.y + (p.pose === 'sit' ? 20 : 0),
        draw: () => drawCharacter(lowCtx, { ...p, time, reduceMotion }),
      }));
      items.sort((a, b) => a.depth - b.depth).forEach((item) => item.draw());
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(low, 0, 0, ROOM_W, ROOM_H);
      drawHud(ctx, labelRef.current.elapsedLabel, labelRef.current.paused);

      people.forEach((p) => {
        const headY = p.y + (p.pose === 'sit' ? 4 : 0);
        drawNameTag(ctx, p.x, headY, p.name, {
          isSelf: p.self, isHost: p.id === String(hostId), paused: false,
        });
        const text = bubbles.get(p.id);
        if (text) drawBubble(ctx, p.x, headY, text);
        const emote = p.self ? emoteRef.current : p.emoteState;
        if (emote?.glyph && emote.until > nowMs) {
          drawEmote(ctx, p.x, headY, emote.glyph, 1 - (emote.until - nowMs) / EMOTE_MS);
        }
      });
      if (cat.bubbleUntil > nowMs) drawBubble(ctx, cat.x, cat.y + 34, 'mrrp! \u2665');
      if (!reduceMotion) drawMotes(ctx, time);
      ctx.drawImage(overlay, 0, 0);

      // Seat hint while hovering a free chair is handled with the cursor style in CSS.
      raf = window.requestAnimationFrame(frame);
    };
    raf = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [hostId, onSeatChange, takenSeatIds, userId, username]);

  const sitFirstFree = () => {
    const free = SEATS.find((seat) => !takenSeatIds().has(seat.id));
    if (!free) return;
    const me = selfRef.current;
    if (me.seatId) standUp();
    me.wantSeat = free;
    goTo({ x: free.stand.x, y: free.stand.y });
  };

  return (
    <div className="study-room">
      <canvas
        ref={canvasRef}
        className="study-room-canvas"
        tabIndex={0}
        role="application"
        aria-label="Study room. Click the floor to walk, click a chair to sit. WASD or arrow keys also move you; E stands up."
        data-testid="study-room-canvas"
        onPointerDown={(event) => { event.currentTarget.focus(); handlePointer(event); }}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onBlur={() => keysRef.current.clear()}
      />
      <div className="study-room-emotes" role="group" aria-label="Reactions">
        {EMOTES.map((name, i) => (
          <button
            key={name}
            type="button"
            className="study-room-emote"
            onClick={() => sendEmote(name)}
            title={`${EMOTE_LABELS[name]} (${i + 1})`}
            aria-label={EMOTE_LABELS[name]}
          >
            {EMOTE_GLYPHS[name]}
          </button>
        ))}
      </div>
      <div className="study-room-toolbar">
        <p className="study-room-hint">Click the floor to walk, click a chair to sit. WASD / arrows move you, E stands up, 1-5 send a reaction. Pet the cat!</p>
        <button type="button" className="compact-button" onClick={sitFirstFree} data-testid="study-room-sit">
          Find me a seat
        </button>
        <button type="button" className="secondary-button" onClick={standUp}>
          Stand up
        </button>
      </div>
      <p className="visually-hidden" aria-live="polite">{announce}</p>
    </div>
  );
};

StudyRoomScene.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  username: PropTypes.string,
  sessionId: PropTypes.string.isRequired,
  hostId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  messages: PropTypes.arrayOf(PropTypes.object),
  elapsedLabel: PropTypes.string,
  paused: PropTypes.bool,
  onSeatChange: PropTypes.func,
};

export default StudyRoomScene;
