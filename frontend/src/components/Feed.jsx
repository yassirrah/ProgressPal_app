import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cheerSession, getStoredUser } from '../lib/api';
import useActivityTypesById from '../hooks/useActivityTypesById';
import useFeedComments from '../hooks/useFeedComments';
import useFeedSessions from '../hooks/useFeedSessions';
import useFloatingLiveSession from '../hooks/useFloatingLiveSession';
import useJoinRequests from '../hooks/useJoinRequests';
import useSuggestedFriends from '../hooks/useSuggestedFriends';
import AppToast from './AppToast';
import FeedCard from './feed/FeedCard';
import FeedSidebar from './feed/FeedSidebar';
import FeedToolbar from './feed/FeedToolbar';
import FloatingLiveTimer from './feed/FloatingLiveTimer';
import SuggestedFriendsCard from './feed/SuggestedFriendsCard';
import { getLikeSummaryState, getSidebarStats, isSessionOngoing, isSessionPaused } from '../lib/feedHelpers';
import { formatClock, getElapsedSeconds } from '../lib/sessionTime';

const Feed = () => {
  const navigate = useNavigate();
  const currentUser = useMemo(() => getStoredUser(), []);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortOrder, setSortOrder] = useState('RECENT');
  const [toast, setToast] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [cheerPendingBySession, setCheerPendingBySession] = useState({});

  const activityTypesById = useActivityTypesById(currentUser);
  const {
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
  } = useFeedSessions({ currentUser, activityTypesById });
  const comments = useFeedComments({ currentUser, feedItems });
  const liveTimer = useFloatingLiveSession({ currentUser, onChanged: refreshFeed });
  const liveSessionId = liveTimer.session?.id;

  const showToast = (text, options = {}) => {
    setToast({
      id: Date.now(),
      text,
      actionLabel: options.actionLabel || null,
      onAction: options.onAction || null,
      durationMs: options.durationMs || 3200,
    });
  };

  const {
    suggestedFriends, suggestionsLoading, sendingSuggestionId, handleSendSuggestionRequest,
  } = useSuggestedFriends({
    currentUser,
    onSent: (candidate) => showToast(`Friend request sent to ${candidate.username || 'user'}.`),
    onError: setError,
  });

  // Booleans derived from feedItems. The polling effects below depend on these instead of
  // feedItems itself, so a silent refresh (a new array every few seconds) does not tear down
  // and restart the intervals or fire an extra join-request fetch.
  const hasJoinableLiveCards = useMemo(
    () => feedItems.some(
      (item) => (isSessionOngoing(item) || isSessionPaused(item)) && item.userId !== currentUser?.id,
    ),
    [feedItems, currentUser?.id],
  );
  const hasOngoingFeedSessions = useMemo(
    () => feedItems.some((item) => isSessionOngoing(item)),
    [feedItems],
  );

  const { joinRequestSubmittingBySession, getJoinRequestStatus, handleSubmitJoinRequest } = useJoinRequests({
    currentUser,
    hasJoinableLiveCards,
    onSent: (item) => showToast(`Join request sent to ${item.username}.`),
    onError: setError,
  });

  useEffect(() => {
    const hasLiveSessions = hasOngoingFeedSessions || Boolean(liveSessionId);
    if (!hasLiveSessions) return;

    const intervalId = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [hasOngoingFeedSessions, liveSessionId]);

  useEffect(() => {
    if (!toast) return undefined;
    const timeoutId = window.setTimeout(() => setToast(null), toast.durationMs || 3200);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  const handleCheer = async (item) => {
    if (!currentUser?.id || cheerPendingBySession[item.id]) return;
    try {
      setCheerPendingBySession((prev) => ({ ...prev, [item.id]: true }));
      setError('');
      await cheerSession(currentUser.id, item.id);
      showToast(`You cheered ${item.username} on!`);
    } catch (err) {
      setError(err.message || 'Failed to send cheer');
    } finally {
      setCheerPendingBySession((prev) => ({ ...prev, [item.id]: false }));
    }
  };

  const handleToggleLike = async (item) => {
    const liked = await toggleLike(item);
    if (liked === null) return;
    showToast(liked ? `You liked ${item.username}'s session.` : 'Like removed.');
  };

  const openProfile = (userId) => {
    if (!userId) return;
    navigate(`/users/${userId}/profile`);
  };

  const visibleFeedItems = useMemo(() => {
    const filtered = feedItems.filter((item) => {
      if (statusFilter === 'LIVE') {
        return isSessionOngoing(item) || isSessionPaused(item);
      }
      if (statusFilter === 'FINISHED') {
        return !isSessionOngoing(item) && !isSessionPaused(item);
      }
      return true;
    });

    filtered.sort((a, b) => {
      const left = new Date(a.startedAt).getTime();
      const right = new Date(b.startedAt).getTime();
      return sortOrder === 'RECENT' ? right - left : left - right;
    });

    return filtered;
  }, [feedItems, sortOrder, statusFilter]);

  const sidebarStats = useMemo(
    () => getSidebarStats({
      mySessions, mySessionTotal, activityDays, now,
    }),
    [activityDays, mySessionTotal, mySessions, now],
  );

  const identityBio = (currentUser?.bio || '').trim();

  return (
    <div className="feed-layout">
      <FeedSidebar
        currentUser={currentUser}
        identityBio={identityBio}
        sidebarStats={sidebarStats}
        onOpenProfile={(userId) => navigate(`/users/${userId}/profile`)}
      />

      <div className="feed-page">
        <div className="feed-top">
          <h1 className="feed-title">Friends Feed</h1>
          <p className="message-muted" style={{ margin: 0 }}>
            See what you and your friends are doing and join live sessions.
          </p>
        </div>
        <FeedToolbar
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          sortOrder={sortOrder}
          onSortOrderChange={setSortOrder}
        />
        <div className="friends-divider" />
        {error && <p className="message-error">{error}</p>}
        {loading && <p>Loading...</p>}

        {visibleFeedItems.length === 0 ? (
          !loading && <p>No sessions for this filter yet.</p>
        ) : (
          <div className="feed-grid">
            {visibleFeedItems.map((item) => (
              <FeedCard
                key={item.id}
                item={item}
                currentUser={currentUser}
                now={now}
                likeState={likesBySession[item.id] || getLikeSummaryState(item)}
                likePending={likePendingBySession[item.id]}
                onToggleLike={handleToggleLike}
                joinStatus={getJoinRequestStatus(item.id)}
                joinSubmitting={joinRequestSubmittingBySession[item.id]}
                onRequestJoin={handleSubmitJoinRequest}
                cheerPending={Boolean(cheerPendingBySession[item.id])}
                onCheer={handleCheer}
                comments={comments}
                onOpenProfile={openProfile}
                onError={setError}
              />
            ))}
          </div>
        )}

        {hasMore && (
          <button
            type="button"
            className="secondary-button feed-load-more"
            onClick={loadMore}
            disabled={loadingMore}
          >
            {loadingMore ? 'Loading...' : 'Load more'}
          </button>
        )}
      </div>

      <SuggestedFriendsCard
        suggestedFriends={suggestedFriends}
        loading={suggestionsLoading}
        sendingSuggestionId={sendingSuggestionId}
        onSendRequest={handleSendSuggestionRequest}
        onOpenProfile={(userId) => navigate(`/users/${userId}/profile`)}
      />

      {liveSessionId && (
        <FloatingLiveTimer
          key={liveSessionId}
          activityName={activityTypesById[liveTimer.session.activityTypeId]?.name
            || liveTimer.session.activityTypeName
            || 'Live session'}
          elapsed={formatClock(getElapsedSeconds(liveTimer.session, now))}
          isPaused={isSessionPaused(liveTimer.session)}
          saving={liveTimer.saving}
          error={liveTimer.error}
          onTogglePause={liveTimer.togglePause}
        />
      )}

      <AppToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default Feed;
