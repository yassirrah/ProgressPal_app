import { countSessionsByDay, getCurrentStreak } from './homeHelpers';
import { getElapsedSeconds } from './sessionTime';

export const isSessionPaused = (item) => Boolean(item?.paused ?? (item?.pausedAt && !item?.endedAt));
export const isSessionOngoing = (item) => Boolean(item?.ongoing ?? (!item?.endedAt && !isSessionPaused(item)));
export const isPrivateVisibility = (item) => String(item?.visibility || '').toUpperCase() === 'PRIVATE';
export const normalizeLiveSession = (session) => (session?.id && !session.endedAt ? session : null);
const SUGGEST_AVATAR_TONES = ['teal', 'purple', 'amber'];
const FLOATING_TIMER_EDGE_GAP = 12;
export const DEFAULT_EXPANDED_REPLY_LIMIT = 5;

export const getSummaryCount = (value, fallback = 0) => {
  if (value == null || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : fallback;
};

const getSummaryBoolean = (value, fallback = false) => {
  if (typeof value === 'boolean') return value;
  if (value == null) return fallback;
  return String(value).toLowerCase() === 'true';
};

export const getLikeSummaryState = (item, fallback = {}) => ({
  likesCount: getSummaryCount(item?.likesCount, getSummaryCount(fallback.likesCount, 0)),
  likedByMe: getSummaryBoolean(item?.likedByMe, Boolean(fallback.likedByMe)),
});

export const clampFloatingTimerPosition = (x, y, width, height) => {
  if (typeof window === 'undefined') return { x, y };
  const maxX = Math.max(FLOATING_TIMER_EDGE_GAP, window.innerWidth - width - FLOATING_TIMER_EDGE_GAP);
  const maxY = Math.max(FLOATING_TIMER_EDGE_GAP, window.innerHeight - height - FLOATING_TIMER_EDGE_GAP);
  return {
    x: Math.min(Math.max(FLOATING_TIMER_EDGE_GAP, x), maxX),
    y: Math.min(Math.max(FLOATING_TIMER_EDGE_GAP, y), maxY),
  };
};

export const getReplyFormKey = (sessionId, commentId) => `${sessionId}:${commentId}`;
export const getReplyThreadKey = (sessionId, commentId) => `${sessionId}:${commentId}`;

export const isReplyComment = (comment) => comment?.parentCommentId != null;

const getMentionText = (username) => {
  const normalized = String(username || '').trim().replace(/^@+/, '').split(/\s+/)[0];
  return normalized ? `@${normalized}` : '';
};

const startsWithMention = (text, mention) => {
  const trimmed = String(text || '').trimStart();
  return trimmed === mention || trimmed.startsWith(`${mention} `) || trimmed.startsWith(`${mention}\n`);
};

export const ensureLeadingMention = (text, username, { keepTrailingSpace = false } = {}) => {
  const mention = getMentionText(username);
  const current = String(text || '');
  const trimmedStart = current.trimStart();

  if (!mention) return keepTrailingSpace ? current : current.trim();
  if (startsWithMention(trimmedStart, mention)) return keepTrailingSpace ? current : trimmedStart.trim();
  if (!trimmedStart) return keepTrailingSpace ? `${mention} ` : mention;
  return `${mention} ${keepTrailingSpace ? trimmedStart : trimmedStart.trim()}`;
};

export const getReplySubmitContent = (draft, targetComment) => (
  isReplyComment(targetComment)
    ? ensureLeadingMention(draft, targetComment.authorUsername)
    : String(draft || '').trim()
);

export const hasReplyDraftContent = (draft, targetComment) => {
  const trimmed = String(draft || '').trim();
  if (!trimmed) return false;
  if (!isReplyComment(targetComment)) return true;

  const mention = getMentionText(targetComment.authorUsername);
  if (!mention || !startsWithMention(trimmed, mention)) return true;
  return trimmed.slice(mention.length).trim().length > 0;
};

export const groupCommentsWithReplies = (comments) => {
  const ordered = [...(comments || [])]
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  const commentsById = new Map(ordered.map((comment) => [String(comment.id), comment]));
  const repliesByParentId = new Map();
  const topLevelComments = [];

  ordered.forEach((comment) => {
    if (comment?.parentCommentId == null) {
      topLevelComments.push(comment);
      return;
    }

    const parentId = String(comment.parentCommentId);
    const replyTargetId = comment.replyToCommentId ?? comment.parentCommentId;
    const replyTarget = replyTargetId != null ? commentsById.get(String(replyTargetId)) : null;
    const replies = repliesByParentId.get(parentId) || [];
    replies.push({
      ...comment,
      replyToAuthorUsername: comment.replyToAuthorUsername || replyTarget?.authorUsername || null,
      replyToAuthorId: comment.replyToAuthorId ?? replyTarget?.authorId ?? null,
    });
    repliesByParentId.set(parentId, replies);
  });

  return topLevelComments.map((comment) => ({
    ...comment,
    replies: repliesByParentId.get(String(comment.id)) || [],
  }));
};

export const formatDurationCompact = (totalSeconds) => {
  const seconds = Math.max(0, totalSeconds);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${remainingSeconds}s`;
  return `${remainingSeconds}s`;
};

export const getSuggestionAvatarTone = (candidate) => {
  const seed = String(candidate?.userId || candidate?.username || '');
  if (!seed) return SUGGEST_AVATAR_TONES[0];
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(index);
    hash |= 0;
  }
  const toneIndex = Math.abs(hash) % SUGGEST_AVATAR_TONES.length;
  return SUGGEST_AVATAR_TONES[toneIndex];
};

export const getSuggestedFriendSignal = (candidate) => {
  if (!candidate) return '';
  const signalParts = [];
  if (candidate.mutualFriends > 0) {
    signalParts.push(`${candidate.mutualFriends} mutual connection${candidate.mutualFriends === 1 ? '' : 's'}`);
  }
  if (candidate.sharedActivityTypes > 0) {
    signalParts.push(`${candidate.sharedActivityTypes} shared habit${candidate.sharedActivityTypes === 1 ? '' : 's'}`);
  }
  if (candidate.interactionCount > 0) {
    signalParts.push(`${candidate.interactionCount} recent interaction${candidate.interactionCount === 1 ? '' : 's'}`);
  }
  if (candidate.recentlyActive) {
    signalParts.push('Active in live sessions');
  }

  if (signalParts.length > 0) {
    return signalParts.slice(0, 2).join(' · ');
  }

  const reason = (Array.isArray(candidate.reasons) ? candidate.reasons : [])
    .map((value) => String(value || '').trim())
    .find((value) => {
      const lower = value.toLowerCase();
      return value && lower !== 'new to your network' && lower !== 'suggested for you';
    });
  return reason || '';
};

export const formatRelativeTime = (value, now) => {
  const ts = new Date(value).getTime();
  const diffSeconds = Math.max(0, Math.floor((now - ts) / 1000));
  if (diffSeconds < 60) return `${diffSeconds}s ago`;
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
};

export const formatMetric = (item) => {
  if (item.metricValue == null) return null;
  const label = item.metricLabel || 'units';
  return `${item.metricValue} ${label}`;
};

export const formatMetricPill = (item) => {
  const metricText = formatMetric(item);
  if (!metricText) return null;
  const label = (item.metricLabel || '').toLowerCase();
  if (label === 'game' || label === 'games') {
    return `${item.metricValue} ${label} played`;
  }
  return metricText;
};

export const getActivityIconKey = (activityName) => {
  const value = (activityName || '').toLowerCase();
  if (value.includes('study') || value.includes('read') || value.includes('learn')) return 'study';
  if (value.includes('gym') || value.includes('workout') || value.includes('fitness')) return 'fitness';
  if (value.includes('chess')) return 'chess';
  if (value.includes('code') || value.includes('program') || value.includes('dev')) return 'coding';
  if (value.includes('run') || value.includes('jog')) return 'run';
  if (value.includes('write')) return 'write';
  return 'default';
};

/** The numbers in the feed's left column, worked out from your own sessions. */
export const getSidebarStats = ({ mySessions, mySessionTotal, activityDays, now }) => {
  const dayMs = 24 * 60 * 60 * 1000;
  const nowMs = now;
  const sevenDaysAgo = nowMs - (7 * dayMs);
  const fourteenDaysAgo = nowMs - (14 * dayMs);
  const recentActiveDayKeys = new Set();

  let sessionsLast7 = 0;
  let sessionsPrev7 = 0;
  let visibleDurationLast7 = 0;
  let liveStatus = 'Offline';

  mySessions.forEach((session) => {
    if (!session?.startedAt) return;
    const startedMs = new Date(session.startedAt).getTime();
    if (Number.isNaN(startedMs)) return;

    const started = new Date(startedMs);
    const dayKey = `${started.getFullYear()}-${started.getMonth() + 1}-${started.getDate()}`;
    if (startedMs >= sevenDaysAgo) {
      sessionsLast7 += 1;
      recentActiveDayKeys.add(dayKey);
      visibleDurationLast7 += getElapsedSeconds(session, now);
    } else if (startedMs >= fourteenDaysAgo) {
      sessionsPrev7 += 1;
    }

    if (isSessionPaused(session)) {
      liveStatus = 'Paused now';
    } else if (isSessionOngoing(session) && liveStatus !== 'Paused now') {
      liveStatus = 'Live now';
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
    totalSessions: mySessionTotal,
    sessionsLast7,
    activeDaysLast7: recentActiveDayKeys.size,
    visibleDurationLast7,
    streak,
    trendText,
    trendTone,
    liveStatus,
  };
};

/** Everything the comment button and the panel need to know about one session's comments. */
export const getCommentsViewState = (item, comments) => {
  const loaded = comments.commentsBySession[item.id];
  const hasLoaded = Array.isArray(loaded);
  const list = hasLoaded ? loaded : [];
  const count = hasLoaded ? list.length : getSummaryCount(item.commentCount);
  const isComposerOpen = Boolean(comments.commentComposerOpenBySession[item.id]);
  const canToggle = hasLoaded && count > 0;
  const isCollapsed = canToggle && Boolean(comments.commentCollapsedBySession[item.id]);
  const buttonLabel = canToggle
    ? (isCollapsed ? 'Expand comments' : 'Collapse comments')
    : (count > 0 ? 'Open comments' : (isComposerOpen ? 'Hide comment form' : 'Add comment'));
  const hasContent = isComposerOpen
    || Boolean(comments.commentLoadingBySession[item.id])
    || Boolean(comments.commentErrorBySession[item.id])
    || (hasLoaded && count > 0);
  return { list, count, isComposerOpen, canToggle, isCollapsed, buttonLabel, hasContent };
};

/**
 * Merges newest-first lists that may each have more on the server into one timeline. It stops at the
 * point down to which every list is complete, so loading more only ever adds below what is shown.
 * Unfinished sessions are always kept.
 */
export const buildTimeline = (sources) => {
  const startedMs = (item) => new Date(item.startedAt).getTime();
  const incomplete = sources.filter(({ items, total }) => items.length > 0 && items.length < total);
  const cutoff = Math.max(-Infinity, ...incomplete.map(({ items }) => startedMs(items[items.length - 1])));
  const all = Array.from(new Map(sources.flatMap(({ items }) => items).map((item) => [item.id, item])).values());
  const items = all.filter((item) => !item.endedAt || startedMs(item) >= cutoff);
  return { items, hasMore: incomplete.length > 0 || items.length < all.length };
};
