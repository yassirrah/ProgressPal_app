export const AVATAR_TONE_STYLES = [
  {
    background: 'var(--tone-teal-bg)',
    borderColor: 'color-mix(in srgb, var(--tone-teal-text) 24%, var(--border))',
    color: 'var(--tone-teal-text)',
  },
  {
    background: 'var(--tone-purple-bg)',
    borderColor: 'color-mix(in srgb, var(--tone-purple-text) 24%, var(--border))',
    color: 'var(--tone-purple-text)',
  },
  {
    background: 'var(--tone-amber-bg)',
    borderColor: 'color-mix(in srgb, var(--tone-amber-text) 24%, var(--border))',
    color: 'var(--tone-amber-text)',
  },
];

export const formatRelativeFromNow = (value) => {
  if (!value) return '';
  const now = Date.now();
  const ts = new Date(value).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSeconds = Math.max(0, Math.floor((now - ts) / 1000));
  if (diffSeconds < 60) return `${diffSeconds}s ago`;
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
};

/** The running or paused session of each person in a page of the feed, keyed by user id. */
export const getLiveSessionsByUser = (feedItems) => new Map(
  (feedItems || [])
    .filter((item) => item?.userId && !item.endedAt)
    .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime())
    .map((item) => [item.userId, item]),
);

export const describeLiveSession = (session) => {
  const isPaused = Boolean(session.paused ?? session.pausedAt);
  return `${isPaused ? 'Paused' : 'Live now'} · ${session.activityTypeName || 'Session'}`;
};
