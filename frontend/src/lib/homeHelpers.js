import { getElapsedSeconds, getStartOfLastDays } from './sessionTime';

export const parseTimeTargetToMinutes = (raw) => {
  const value = String(raw || '').trim().toLowerCase();
  if (!value) return null;

  const hmsMatch = /^(\d+):(\d{1,2}):(\d{1,2})$/.exec(value);
  if (hmsMatch) {
    const hours = Number(hmsMatch[1]);
    const minutes = Number(hmsMatch[2]);
    const seconds = Number(hmsMatch[3]);
    if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(seconds)) return null;
    if (minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) return null;

    const totalSeconds = (hours * 3600) + (minutes * 60) + seconds;
    if (totalSeconds <= 0) return null;
    return totalSeconds / 60;
  }

  const tokenPattern = /(\d+)\s*([hms])/g;
  let totalSeconds = 0;
  let lastIndex = 0;
  let foundToken = false;
  let match = tokenPattern.exec(value);

  while (match) {
    const between = value.slice(lastIndex, match.index);
    if (between.trim() !== '') return null;

    const amount = Number(match[1]);
    if (!Number.isFinite(amount) || amount < 0) return null;

    const unit = match[2];
    if (unit === 'h') totalSeconds += amount * 3600;
    if (unit === 'm') totalSeconds += amount * 60;
    if (unit === 's') totalSeconds += amount;

    lastIndex = tokenPattern.lastIndex;
    foundToken = true;
    match = tokenPattern.exec(value);
  }

  if (!foundToken) return null;
  if (value.slice(lastIndex).trim() !== '') return null;
  if (totalSeconds <= 0) return null;

  return totalSeconds / 60;
};

export const formatNumber = (value) => {
  if (!Number.isFinite(value)) return String(value);
  if (Number.isInteger(value)) return String(value);
  return Number(value.toFixed(2)).toString();
};

export const formatTimeHmsFromMinutes = (minutes) => {
  const value = Number(minutes);
  if (!Number.isFinite(value)) return String(minutes);
  const totalSeconds = Math.max(0, Math.round(value * 60));
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const normalizeRoomMessages = (payload) => {
  const rows = Array.isArray(payload?.content) ? payload.content : (Array.isArray(payload) ? payload : []);
  const deduped = Array.from(new Map(rows.map((message) => [message.id, message])).values());
  deduped.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  return deduped;
};


export const formatDurationLabel = (totalSeconds) => {
  const safeSeconds = Math.max(0, Number(totalSeconds) || 0);
  const minutes = Math.max(1, Math.round(safeSeconds / 60));
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'}`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (remainingMinutes === 0) return `${hours} hour${hours === 1 ? '' : 's'}`;
  return `${hours}h ${remainingMinutes}m`;
};

export const formatCompactDuration = (totalSeconds) => {
  const safeSeconds = Math.max(0, Number(totalSeconds) || 0);
  const totalMinutes = Math.floor(safeSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  return `${totalMinutes}m`;
};

export const countSessionsWithinDays = (sessions, days) => {
  const source = Array.isArray(sessions) ? sessions : [];
  const nowMs = Date.now();
  const since = nowMs - (days * 24 * 60 * 60 * 1000);
  return source.reduce((count, session) => {
    if (!session?.startedAt) return count;
    const startedMs = new Date(session.startedAt).getTime();
    if (Number.isNaN(startedMs)) return count;
    return startedMs >= since ? count + 1 : count;
  }, 0);
};

const dayKey = (date) => (
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
);

/**
 * Sessions per local day, keyed YYYY-MM-DD. `activityDays` is the server's full year; the loaded
 * sessions add whatever happened since it was fetched.
 */
export const countSessionsByDay = (sessions, activityDays = []) => {
  const loaded = new Map();
  (Array.isArray(sessions) ? sessions : []).forEach((session) => {
    if (!session?.startedAt) return;
    const started = new Date(session.startedAt);
    if (Number.isNaN(started.getTime())) return;
    const key = dayKey(started);
    loaded.set(key, (loaded.get(key) || 0) + 1);
  });

  const counts = new Map((Array.isArray(activityDays) ? activityDays : []).map((day) => [day.date, day.sessions]));
  loaded.forEach((count, key) => counts.set(key, Math.max(count, counts.get(key) || 0)));
  return counts;
};

export const dayCount = (counts, date) => counts.get(dayKey(date)) || 0;

/** Consecutive days up to today. A day with nothing yet does not break the streak until it is over. */
export const getCurrentStreak = (counts) => {
  const cursor = new Date();
  cursor.setHours(12, 0, 0, 0);
  if (!dayCount(counts, cursor)) cursor.setDate(cursor.getDate() - 1);

  let streak = 0;
  while (dayCount(counts, cursor)) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
};

/** The counts as they were before the given session started. */
export const withoutSession = (counts, session) => {
  const started = new Date(session?.startedAt);
  if (Number.isNaN(started.getTime())) return counts;
  const next = new Map(counts);
  const remaining = dayCount(counts, started) - 1;
  if (remaining > 0) next.set(dayKey(started), remaining);
  else next.delete(dayKey(started));
  return next;
};

export const getLongestStreakThisMonth = (counts) => {
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  let longest = 0;
  let current = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    if (dayCount(counts, new Date(now.getFullYear(), now.getMonth(), day))) {
      current += 1;
      longest = Math.max(longest, current);
    } else {
      current = 0;
    }
  }
  return longest;
};

export const formatRoomClock = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

/** Time run today across your sessions, including the live one. */
export const getTodayTotalSeconds = (mySessions, liveSession, now) => {
  const sessions = new Map(
    [...mySessions, ...(liveSession ? [liveSession] : [])]
      .filter((session) => session?.id)
      .map((session) => [session.id, session]),
  );
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const dayStart = today.getTime();
  const dayEnd = dayStart + (24 * 60 * 60 * 1000);

  return Array.from(sessions.values()).reduce((sum, session) => {
    if (!session?.startedAt) return sum;
    const startedMs = new Date(session.startedAt).getTime();
    if (Number.isNaN(startedMs) || startedMs < dayStart || startedMs >= dayEnd) return sum;
    return sum + getElapsedSeconds(session, now);
  }, 0);
};

/** Streak, active days and the week-on-week trend for the side rail. */
export const getMomentumStats = (mySessions, activityDays) => {
  const dayMs = 24 * 60 * 60 * 1000;
  const nowMs = Date.now();
  const sevenDaysAgo = nowMs - (7 * dayMs);
  const fourteenDaysAgo = nowMs - (14 * dayMs);
  const recentActiveDayKeys = new Set();
  const firstRecentDay = getStartOfLastDays(nowMs, 7);

  let sessionsLast7 = 0;
  let sessionsPrev7 = 0;

  mySessions.forEach((session) => {
    if (!session?.startedAt) return;
    const startedMs = new Date(session.startedAt).getTime();
    if (Number.isNaN(startedMs)) return;

    const started = new Date(startedMs);
    const dayKey = `${started.getFullYear()}-${started.getMonth() + 1}-${started.getDate()}`;
    if (startedMs >= sevenDaysAgo) {
      sessionsLast7 += 1;
      if (startedMs >= firstRecentDay) recentActiveDayKeys.add(dayKey);
    } else if (startedMs >= fourteenDaysAgo) {
      sessionsPrev7 += 1;
    }
  });

  const streak = getCurrentStreak(countSessionsByDay(mySessions, activityDays));

  const trendDelta = sessionsLast7 - sessionsPrev7;
  let trendText = 'Same rhythm as last week';
  let trendTone = 'neutral';
  if (trendDelta > 0) {
    trendText = `${trendDelta} more sessions than last week`;
    trendTone = 'up';
  } else if (trendDelta < 0) {
    trendText = `${Math.abs(trendDelta)} fewer sessions than last week`;
    trendTone = 'down';
  }

  return {
    streak,
    activeDaysLast7: recentActiveDayKeys.size,
    trendText,
    trendTone,
  };
};

/** The twelve-week grid of active days. */
export const getActiveDaysWidget = (mySessions, activityDays) => {
  const WEEKS = 12;
  const dayKey = (date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  const dayCounts = countSessionsByDay(mySessions, activityDays);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  // Start on the Sunday WEEKS-1 weeks before this week's Sunday.
  const start = new Date(today);
  start.setDate(today.getDate() - today.getDay() - (WEEKS - 1) * 7);

  const weeks = [];
  let activeDaysCount = 0;
  for (let w = 0; w < WEEKS; w += 1) {
    const days = [];
    for (let d = 0; d < 7; d += 1) {
      const date = new Date(start);
      date.setDate(start.getDate() + w * 7 + d);
      const isFuture = date > today;
      const sessions = isFuture ? 0 : dayCount(dayCounts, date);
      if (sessions > 0) activeDaysCount += 1;
      const label = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
      days.push({
        key: dayKey(date),
        isFuture,
        isToday: date.getTime() === today.getTime(),
        level: sessions >= 3 ? 3 : sessions,
        tooltip: isFuture
          ? ''
          : `${label}: ${sessions > 0 ? `${sessions} session${sessions === 1 ? '' : 's'}` : 'no sessions'}`,
      });
    }
    weeks.push({ key: `week-${w}`, days });
  }

  return { weeks, activeDaysCount, weekCount: WEEKS };
};
