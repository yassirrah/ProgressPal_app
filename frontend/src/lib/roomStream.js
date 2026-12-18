import { client } from './apiClient';
import { authHeaders } from './authStorage';

/**
 * Push channel for a study room (Server-Sent Events over fetch, so the Authorization header works).
 * One connection per session is shared by every subscriber on the page. If the stream cannot be
 * opened, `onStatus(false)` is reported and subscribers keep using their polling endpoints.
 */

const RECONNECT_BASE_MS = 1000;
const RECONNECT_MAX_MS = 15000;
const MAX_FAILURES = 5;

const streams = new Map();

export function parseSseChunk(buffer) {
  const events = [];
  let rest = buffer.replace(/\r\n/g, '\n');
  let boundary = rest.indexOf('\n\n');
  while (boundary !== -1) {
    const block = rest.slice(0, boundary);
    rest = rest.slice(boundary + 2);
    let name = 'message';
    const data = [];
    block.split('\n').forEach((line) => {
      if (line.startsWith(':')) return;
      if (line.startsWith('event:')) name = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
    });
    if (data.length) {
      let payload = data.join('\n');
      try {
        payload = JSON.parse(payload);
      } catch {
        // keep raw text
      }
      events.push({ name, data: payload });
    }
    boundary = rest.indexOf('\n\n');
  }
  return { events, rest };
}

function openStream(sessionId, userId) {
  const entry = { subscribers: new Set(), connected: false, controller: null, timer: null, stopped: false, failures: 0 };

  const setConnected = (value) => {
    if (entry.connected === value) return;
    entry.connected = value;
    entry.subscribers.forEach((sub) => sub.onStatus?.(value));
  };

  const dispatch = ({ name, data }) => {
    const key = { presence: 'onPresence', message: 'onMessage', state: 'onState', ended: 'onEnded', cheer: 'onCheer', joined: 'onJoined', kicked: 'onKicked', left: 'onLeft' }[name];
    if (!key) return;
    entry.subscribers.forEach((sub) => sub[key]?.(data));
  };

  const connect = async () => {
    if (entry.stopped) return;
    entry.controller = new AbortController();
    try {
      const base = String(client.defaults.baseURL || '').replace(/\/$/, '');
      const response = await fetch(`${base}/sessions/${sessionId}/room/stream`, {
        headers: { Accept: 'text/event-stream', ...authHeaders(userId) },
        signal: entry.controller.signal,
      });
      if (!response.ok || !response.body) {
        throw new Error(`stream ${response.status}`);
      }
      entry.failures = 0;
      setConnected(true);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parsed = parseSseChunk(buffer);
        buffer = parsed.rest;
        parsed.events.forEach(dispatch);
      }
    } catch {
      // handled below: reconnect with backoff
    }
    setConnected(false);
    if (entry.stopped) return;
    entry.failures += 1;
    if (entry.failures >= MAX_FAILURES) return; // stay on polling
    const delay = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** (entry.failures - 1));
    entry.timer = window.setTimeout(connect, delay);
  };

  entry.stop = () => {
    entry.stopped = true;
    window.clearTimeout(entry.timer);
    entry.controller?.abort();
  };
  void connect();
  return entry;
}

/**
 * handlers: { onPresence(list), onMessage(message), onState(), onEnded(), onCheer({ userId, username, hostId }), onJoined(user), onKicked({ userId }), onLeft({ userId }), onStatus(connected) }.
 * Returns an unsubscribe function.
 */
export function subscribeRoomStream(sessionId, userId, handlers) {
  if (!sessionId || typeof fetch !== 'function') return () => {};
  let entry = streams.get(sessionId);
  if (!entry) {
    entry = openStream(sessionId, userId);
    streams.set(sessionId, entry);
  }
  entry.subscribers.add(handlers);
  handlers.onStatus?.(entry.connected);
  return () => {
    entry.subscribers.delete(handlers);
    if (entry.subscribers.size === 0) {
      entry.stop();
      if (streams.get(sessionId) === entry) streams.delete(sessionId);
    }
  };
}
