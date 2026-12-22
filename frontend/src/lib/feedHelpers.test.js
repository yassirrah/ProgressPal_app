import { describe, expect, it } from 'vitest';
import {
  ensureLeadingMention,
  formatDurationCompact,
  getLikeSummaryState,
  getReplySubmitContent,
  getSuggestedFriendSignal,
  groupCommentsWithReplies,
  hasReplyDraftContent,
  isSessionOngoing,
  isSessionPaused,
  normalizeLiveSession,
} from './feedHelpers';

describe('session state', () => {
  it('prefers what the server says and falls back to the timestamps', () => {
    expect(isSessionOngoing({ ongoing: false })).toBe(false);
    expect(isSessionOngoing({ endedAt: null })).toBe(true);
    expect(isSessionPaused({ pausedAt: '2026-01-01T10:00:00Z' })).toBe(true);
    expect(isSessionOngoing({ pausedAt: '2026-01-01T10:00:00Z' })).toBe(false);
    expect(normalizeLiveSession({ id: 'a', endedAt: '2026-01-01T10:00:00Z' })).toBeNull();
  });
});

describe('replies', () => {
  const reply = { parentCommentId: 'p', authorUsername: 'sam' };

  it('mentions the person being replied to, once', () => {
    expect(ensureLeadingMention('hello', 'sam')).toBe('@sam hello');
    expect(ensureLeadingMention('@sam hello', 'sam')).toBe('@sam hello');
    expect(getReplySubmitContent('  hi ', reply)).toBe('@sam hi');
    expect(getReplySubmitContent('  hi ', { parentCommentId: null })).toBe('hi');
  });

  it('does not count a bare mention as something to send', () => {
    expect(hasReplyDraftContent('@sam ', reply)).toBe(false);
    expect(hasReplyDraftContent('@sam yes', reply)).toBe(true);
    expect(hasReplyDraftContent('   ', reply)).toBe(false);
  });

  it('groups replies under their comment, oldest first', () => {
    const grouped = groupCommentsWithReplies([
      { id: 3, parentCommentId: 1, createdAt: '2026-01-01T10:02:00Z', authorUsername: 'c' },
      { id: 1, parentCommentId: null, createdAt: '2026-01-01T10:00:00Z', authorUsername: 'a' },
      { id: 2, parentCommentId: 1, createdAt: '2026-01-01T10:01:00Z', authorUsername: 'b' },
    ]);
    expect(grouped).toHaveLength(1);
    expect(grouped[0].replies.map((item) => item.id)).toEqual([2, 3]);
    expect(grouped[0].replies[0].replyToAuthorUsername).toBe('a');
  });
});

describe('labels', () => {
  it('formats short durations', () => {
    expect(formatDurationCompact(-5)).toBe('0s');
    expect(formatDurationCompact(65)).toBe('1m 5s');
    expect(formatDurationCompact(3720)).toBe('1h 2m');
  });

  it('keeps the previous like state when an update has none', () => {
    expect(getLikeSummaryState({}, { likesCount: 2, likedByMe: true })).toEqual({ likesCount: 2, likedByMe: true });
    expect(getLikeSummaryState({ likesCount: 0, likedByMe: false }, { likesCount: 2, likedByMe: true }))
      .toEqual({ likesCount: 0, likedByMe: false });
  });

  it('describes why someone is suggested, ignoring filler reasons', () => {
    expect(getSuggestedFriendSignal({ mutualFriends: 2, recentlyActive: true }))
      .toBe('2 mutual connections · Active in live sessions');
    expect(getSuggestedFriendSignal({ reasons: ['New to your network'] })).toBe('');
  });
});
