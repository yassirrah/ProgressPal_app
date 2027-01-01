import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getActivityDays, getFeed, getMySessions, likeSession, unlikeSession } from '../lib/api';
import { buildTimeline, getLikeSummaryState, getSummaryCount, isSessionOngoing, isSessionPaused } from '../lib/feedHelpers';

const PAGE_SIZE = 20;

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
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  // How many sessions to ask for. A ref, so that asking for more doesn't restart the polling.
  const limitRef = useRef(PAGE_SIZE);
  // Numbers the requests, so a slow, older answer can't replace a newer one.
  const requestedRef = useRef(0);
  const appliedRef = useRef(0);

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

    const limit = limitRef.current;
    requestedRef.current += 1;
    const request = requestedRef.current;

    try {
      if (showLoading) {
        setError('');
      }
      const [feedResponse, mySessionsResponse, days] = await Promise.all([
        getFeed(currentUser.id, 0, limit, { initiator: 'Feed:refreshFeed' }),
        getMySessions(currentUser.id, { page: 0, size: Math.max(100, limit), status: 'ALL' }, { initiator: 'Feed:refreshFeed' }),
        getActivityDays(currentUser.id).catch(() => []),
      ]);
      if (request < appliedRef.current) return;
      appliedRef.current = request;

      const friendItems = feedResponse.content || [];
      const mySessionItems = mySessionsResponse?.content || [];
      setMySessions(mySessionItems);
      setMySessionTotal(mySessionsResponse?.totalElements ?? mySessionItems.length);
      setActivityDays(days);
      // The sidebar totals use at least 100 of your sessions; the feed itself shows as many as asked for.
      const myItems = mySessionItems.slice(0, limit).map(mapMySessionToFeedItem);
      const timeline = buildTimeline([
        { items: friendItems, total: feedResponse.totalElements ?? friendItems.length },
        { items: myItems, total: mySessionsResponse?.totalElements ?? mySessionItems.length },
      ]);
      const nextItems = timeline.items;
      setError('');
      setFeedItems(nextItems);
      setHasMore(timeline.hasMore);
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

  const loadMore = async () => {
    limitRef.current += PAGE_SIZE;
    setLoadingMore(true);
    await refreshFeed();
    setLoadingMore(false);
  };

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
    hasMore,
    loadingMore,
    loadMore,
  };
}
