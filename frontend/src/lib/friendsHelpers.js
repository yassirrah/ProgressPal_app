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
