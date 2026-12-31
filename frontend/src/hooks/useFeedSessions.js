import { useCallback, useEffect, useMemo, useState } from 'react';
import { getActivityDays, getFeed, getMySessions, likeSession, unlikeSession } from '../lib/api';
import { getLikeSummaryState, getSummaryCount, isSessionOngoing, isSessionPaused } from '../lib/feedHelpers';

/**
 * The sessions on the feed (friends' and your own), their likes, and the silent refresh that keeps
 * them current.
 */
export default function useFeedSessions({ currentUser, activityTypesById }) {
  const [feedItems, setFeedItems] = useState([]);
  const [mySessions, setMySessions] = useState([]);
  const [mySessionTotal, setMySessionTotal] = useState(0);
  const [activityDays, setActivityDays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [likesBySession, setLikesBySession] = useState({});
  const [likePendingBySession, setLikePendingBySession] = useState({});

  const mapMySessionToFeedItem = useCallback((session) => {
    const activityType = activityTypesById[session.activityTypeId];
    return {
      ...session,
      username: currentUser?.username || 'You',
      profileImage: currentUser?.profileImage || null,
      activityTypeName: activityType?.name || 'Activity',
      metricLabel: activityType?.metricLabel || null,
      metricValue: session.metricValue ?? session.metricCurrentValue ?? null,
    };
  }, [activityTypesById, currentUser]);

  const refreshFeed = useCallback(async ({ showLoading = false } = {}) => {
    if (!currentUser?.id) {
      setFeedItems([]);
      setMySessions([]);
      setLikesBySession({});
      setLoading(false);
      setError('Please log in to view your friends feed');
      return;
    }

    if (showLoading) {
      setLoading(true);
    }

    try {
      if (showLoading) {
        setError('');
      }
      const [feedResponse, mySessionsResponse, days] = await Promise.all([
        getFeed(currentUser.id, 0, 20, { initiator: 'Feed:refreshFeed' }),
        getMySessions(currentUser.id, { page: 0, size: 100, status: 'ALL' }, { initiator: 'Feed:refreshFeed' }),
        getActivityDays(currentUser.id).catch(() => []),
      ]);

      const friendItems = feedResponse.content || [];
      const mySessionItems = mySessionsResponse?.content || [];
      setMySessions(mySessionItems);
      setMySessionTotal(mySessionsResponse?.totalElements ?? mySessionItems.length);
      setActivityDays(days);
      // The sidebar totals use up to 100 of your sessions; the feed itself shows the newest 20.
      const myItems = mySessionItems.slice(0, 20).map(mapMySessionToFeedItem);
      const mergedItems = [...friendItems, ...myItems];
      const dedupedItems = Array.from(new Map(mergedItems.map((item) => [item.id, item])).values());

      const nextItems = dedupedItems;
      setError('');
      setFeedItems(nextItems);
      setLikesBySession((prev) => {
        const next = {};
        nextItems.forEach((item) => {
          next[item.id] = getLikeSummaryState(item, prev[item.id]);
        });
        return next;
      });
    } catch (err) {
      setError(err.message || 'Failed to load feed');
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  }, [currentUser, mapMySessionToFeedItem]);

  useEffect(() => {
    refreshFeed({ showLoading: true });
  }, [refreshFeed]);

  const hasActiveFeedSessions = useMemo(
    () => feedItems.some((item) => isSessionOngoing(item) || isSessionPaused(item)),
    [feedItems],
  );

  useEffect(() => {
    if (!currentUser?.id) return undefined;

    const pollIntervalMs = hasActiveFeedSessions ? 4000 : 15000;

    const refreshSilently = () => {
      if (document.visibilityState !== 'visible') return;
      refreshFeed();
    };

    const intervalId = window.setInterval(refreshSilently, pollIntervalMs);
    const handleFocus = () => refreshFeed();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshFeed();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [currentUser?.id, hasActiveFeedSessions, refreshFeed]);

  /** Returns whether it is now liked, or null if nothing changed. */
  const toggleLike = async (item) => {
    if (!currentUser?.id) {
      setError('Please log in to like sessions');
      return null;
    }
    if (likePendingBySession[item.id]) return null;

    const current = likesBySession[item.id] || getLikeSummaryState(item);

    try {
      setLikePendingBySession((prev) => ({ ...prev, [item.id]: true }));
      setError('');
      const summary = current.likedByMe
        ? await unlikeSession(currentUser.id, item.id)
        : await likeSession(currentUser.id, item.id);

      const fallbackLikedByMe = !current.likedByMe;
      const fallbackLikesCount = getSummaryCount(
        current.likesCount + (fallbackLikedByMe ? 1 : -1),
      );

      setLikesBySession((prev) => ({
        ...prev,
        [item.id]: getLikeSummaryState(summary, {
          likesCount: fallbackLikesCount,
          likedByMe: fallbackLikedByMe,
        }),
      }));

      return fallbackLikedByMe;
    } catch (err) {
      setError(err.message || 'Failed to update like');
      return null;
    } finally {
      setLikePendingBySession((prev) => ({ ...prev, [item.id]: false }));
    }
  };

  return {
    feedItems,
    mySessions,
    mySessionTotal,
    activityDays,
    loading,
    error,
    setError,
    refreshFeed,
    likesBySession,
    likePendingBySession,
    toggleLike,
  };
}
