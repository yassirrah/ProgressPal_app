/** Seconds a session has actually run at `now` (ms), leaving out paused time. */
export const getElapsedSeconds = (session, now) => {
  if (!session?.startedAt) return 0;
  const startedMs = new Date(session.startedAt).getTime();
  const endMs = session.endedAt ? new Date(session.endedAt).getTime() : now;
  const rawSeconds = Math.max(0, Math.floor((endMs - startedMs) / 1000));
  const persistedPaused = Number(session.pausedDurationSeconds ?? 0);
  let pausedSeconds = Number.isFinite(persistedPaused) ? persistedPaused : 0;
  if (session.pausedAt) {
    const pausedStartMs = new Date(session.pausedAt).getTime();
    pausedSeconds += Math.max(0, Math.floor((endMs - pausedStartMs) / 1000));
  }
  return Math.max(0, rawSeconds - pausedSeconds);
};

/** `HH:MM:SS` */
export const formatClock = (totalSeconds) => {
  const seconds = Math.max(0, Math.floor(totalSeconds || 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return [hours, minutes, seconds % 60].map((value) => String(value).padStart(2, '0')).join(':');
};

/** Local midnight at the start of the last `days` calendar days, today included. */
export const getStartOfLastDays = (now, days) => {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  return start.getTime();
};
