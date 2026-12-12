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
