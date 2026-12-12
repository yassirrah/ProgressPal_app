export const isSessionPaused = (item) => Boolean(item?.paused ?? (item?.pausedAt && !item?.endedAt));
export const isSessionOngoing = (item) => Boolean(item?.ongoing ?? (!item?.endedAt && !isSessionPaused(item)));
export const isPrivateVisibility = (item) => String(item?.visibility || '').toUpperCase() === 'PRIVATE';
export const normalizeLiveSession = (session) => (session?.id && !session.endedAt ? session : null);
export const SUGGEST_AVATAR_TONES = ['teal', 'purple', 'amber'];
export const FLOATING_TIMER_EDGE_GAP = 12;
export const DEFAULT_EXPANDED_REPLY_LIMIT = 5;

export const getSummaryCount = (value, fallback = 0) => {
  if (value == null || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : fallback;
};

export const getSummaryBoolean = (value, fallback = false) => {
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

export const getMentionText = (username) => {
  const normalized = String(username || '').trim().replace(/^@+/, '').split(/\s+/)[0];
  return normalized ? `@${normalized}` : '';
};

export const startsWithMention = (text, mention) => {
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
