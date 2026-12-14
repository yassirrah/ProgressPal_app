import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { putSessionRoomPresence } from '../../lib/api';
import {
  ROOM_H, ROOM_W, SEATS, SPAWN, WALK_SPEED,
  appearanceFor, clampToFloor, facingFromVector, moveWithCollision, seatAtPoint, seatById,
} from '../../lib/roomScene';
import {
  drawBackdrop, drawBubble, drawCharacter, drawHud, drawNameTag, drawProps,
} from './drawRoom';

const PRESENCE_INTERVAL_MS = 800;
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
    target: null, wantSeat: null, phase: 0, stuck: 0,
  });
  const remotesRef = useRef(new Map());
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

  const handlePointer = useCallback((event) => {
    const me = selfRef.current;
    const point = toRoomPoint(event);
    const seat = seatAtPoint(point.x, point.y, takenSeatIds());
    if (seat && seat.id !== me.seatId) {
      if (me.seatId) standUp();
      me.wantSeat = seat;
      me.target = { x: seat.stand.x, y: seat.stand.y };
      return;
    }
    if (me.seatId) standUp();
    me.wantSeat = null;
    me.target = clampToFloor(point.x, point.y);
  }, [standUp, takenSeatIds, toRoomPoint]);

  const handleKeyDown = useCallback((event) => {
    if (KEY_DIRS[event.key]) {
      event.preventDefault();
      keysRef.current.add(event.key);
      const me = selfRef.current;
      me.target = null;
      me.wantSeat = null;
      if (me.seatId) standUp();
    } else if (event.key === 'e' || event.key === 'E' || event.key === 'Escape') {
      if (selfRef.current.seatId) standUp();
    }
  }, [standUp]);

  const handleKeyUp = useCallback((event) => {
    keysRef.current.delete(event.key);
  }, []);

  // Presence heartbeat: send my state, receive everyone else's.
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
        }, { initiator: 'StudyRoomScene:presence' });
        if (cancelled) return;
        const seen = new Set();
        list.forEach((p) => {
          if (String(p.userId) === String(userId)) return;
          seen.add(p.userId);
          const existing = remotesRef.current.get(p.userId);
          if (existing) {
            Object.assign(existing, {
              tx: p.x, ty: p.y, facing: p.facing, pose: p.pose, seatId: p.seatId, name: p.username,
            });
          } else {
            remotesRef.current.set(p.userId, {
              id: p.userId, name: p.username, x: p.x, y: p.y, tx: p.x, ty: p.y,
              facing: p.facing, pose: p.pose, seatId: p.seatId, phase: 0, look: appearanceFor(p.userId),
            });
          }
        });
        [...remotesRef.current.keys()].forEach((id) => {
          if (!seen.has(id)) remotesRef.current.delete(id);
        });
      } catch {
        // A dropped heartbeat is fine; the room page surfaces real load errors itself.
      } finally {
        inFlight = false;
      }
    };

    void tick();
    const id = window.setInterval(tick, PRESENCE_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [sessionId, userId]);

  // Render + movement loop.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const reduceMotion = prefersReducedMotion();
    const myLook = appearanceFor(userId);

    const backdrop = document.createElement('canvas');
    backdrop.width = ROOM_W;
    backdrop.height = ROOM_H;
    drawBackdrop(backdrop.getContext('2d'));
    backdropRef.current = backdrop;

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
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const me = selfRef.current;

      // --- my movement ---
      let dx = 0;
      let dy = 0;
      keysRef.current.forEach((key) => {
        const dir = KEY_DIRS[key];
        if (dir) { dx += dir[0]; dy += dir[1]; }
      });
      if (!dx && !dy && me.target) {
        const vx = me.target.x - me.x;
        const vy = me.target.y - me.y;
        const dist = Math.hypot(vx, vy);
        if (dist < 3) {
          me.target = null;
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
        }
      }
      if (me.pose !== 'sit') {
        if (dx || dy) {
          const len = Math.hypot(dx, dy) || 1;
          const step = WALK_SPEED * dt;
          const next = moveWithCollision(me, (dx / len) * step, (dy / len) * step);
          const moved = Math.hypot(next.x - me.x, next.y - me.y);
          me.stuck = moved < step * 0.2 ? me.stuck + dt : 0;
          if (me.stuck > 0.5) { me.target = null; me.wantSeat = null; me.stuck = 0; }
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

      // --- draw ---
      const scale = canvas.width / ROOM_W;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.drawImage(backdropRef.current, 0, 0);
      drawHud(ctx, labelRef.current.elapsedLabel, labelRef.current.paused);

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

      const items = drawProps(ctx, occupied);
      const people = [{
        id: String(userId), x: me.x, y: me.y, facing: me.facing, pose: me.pose, phase: me.phase,
        look: myLook, name: username || 'You', self: true,
      }];
      remotesRef.current.forEach((r) => people.push({
        id: String(r.id), x: r.x, y: r.y, facing: r.facing,
        pose: r.moving ? 'walk' : r.pose, phase: r.phase, look: r.look, name: r.name || 'Guest',
      }));
      people.forEach((p) => items.push({
        depth: p.y + (p.pose === 'sit' ? 20 : 0),
        draw: () => drawCharacter(ctx, { ...p, time, reduceMotion }),
      }));
      items.sort((a, b) => a.depth - b.depth).forEach((item) => item.draw());

      people.forEach((p) => {
        const headY = p.y + (p.pose === 'sit' ? 8 : 0);
        drawNameTag(ctx, p.x, headY, p.name, {
          isSelf: p.self, isHost: p.id === String(hostId), paused: false,
        });
        const text = bubbles.get(p.id);
        if (text) drawBubble(ctx, p.x, headY, text);
      });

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
    me.target = { x: free.stand.x, y: free.stand.y };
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
      <div className="study-room-toolbar">
        <p className="study-room-hint">Click the floor to walk, click a chair to sit. WASD / arrows move you, E stands up.</p>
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
