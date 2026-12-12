export const DEFAULT_ACTIVITY_ICON = '🏷️';
export const DEFAULT_ACTIVITY_COLOR = '#0ea5a8';
export const ACTIVITY_TYPE_COLOR_STORAGE_KEY = 'progresspal-activity-type-colors';

export const ACTIVITY_ICON_OPTIONS = [
  { key: 'book', emoji: '📚', label: 'Reading' },
  { key: 'code', emoji: '💻', label: 'Coding' },
  { key: 'gym', emoji: '🏋️', label: 'Workout' },
  { key: 'music', emoji: '🎵', label: 'Music' },
  { key: 'write', emoji: '✍️', label: 'Writing' },
  { key: 'run', emoji: '🏃', label: 'Running' },
  { key: 'meditate', emoji: '🧘', label: 'Meditation' },
  { key: 'study', emoji: '🎓', label: 'Study' },
  { key: 'design', emoji: '🎨', label: 'Design' },
  { key: 'language', emoji: '🗣️', label: 'Language' },
  { key: 'plan', emoji: '🗓️', label: 'Planning' },
  { key: 'build', emoji: '🛠️', label: 'Building' },
  { key: 'read', emoji: '📖', label: 'Deep Read' },
  { key: 'focus', emoji: '🎯', label: 'Focus' },
];

export const ACTIVITY_COLOR_OPTIONS = [
  '#0ea5a8',
  '#2563eb',
  '#22c55e',
  '#f97316',
  '#a855f7',
  '#f43f5e',
  '#14b8a6',
  '#84cc16',
  '#f59e0b',
  '#64748b',
];

export const buildPresetIconUrl = (emoji, key) => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><text x='50%' y='50%' dominant-baseline='central' text-anchor='middle' font-size='40'>${emoji}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}#pp-icon=${key}`;
};

export const ICON_URL_BY_KEY = ACTIVITY_ICON_OPTIONS.reduce((acc, option) => {
  acc[option.key] = buildPresetIconUrl(option.emoji, option.key);
  return acc;
}, {});

export const resolvePresetIconKey = (iconUrl) => {
  const match = /#pp-icon=([a-z0-9-]+)/i.exec(String(iconUrl || ''));
  if (!match?.[1]) return '';
  return ACTIVITY_ICON_OPTIONS.some((option) => option.key === match[1]) ? match[1] : '';
};

export const loadStoredTypeColors = () => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ACTIVITY_TYPE_COLOR_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed;
  } catch {
    return {};
  }
};

export const buildActivityTypePayload = ({ name, iconUrl = null, metricKind, metricLabel }) => {
  const normalizedKind = metricKind || 'NONE';
  return {
    name,
    iconUrl: iconUrl || null,
    metricKind: normalizedKind,
    metricLabel: normalizedKind === 'NONE' ? null : (metricLabel?.trim() || null),
  };
};
