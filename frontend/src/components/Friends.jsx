import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  acceptFriendRequest,
  deleteFriend,
  getFeed,
  getFriendSuggestions,
  getFriends,
  getIncomingFriendRequests,
  getStoredUser,
  rejectFriendRequest,
  searchUsersByUsername,
  sendFriendRequest,
} from '../lib/api';
import { AVATAR_TONE_STYLES, describeLiveSession, getLiveSessionsByUser } from '../lib/friendsHelpers';
import FriendsHeader from './friends/FriendsHeader';
import AddFriendPanel from './friends/AddFriendPanel';
import RequestsPanel from './friends/RequestsPanel';
import DiscoverSection from './friends/DiscoverSection';
import CircleSection from './friends/CircleSection';

const Friends = () => {
  const navigate = useNavigate();
  const user = useMemo(() => getStoredUser(), []);
  const [friends, setFriends] = useState([]);
  const [liveSessionsByUser, setLiveSessionsByUser] = useState(() => new Map());
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [suggestedFriends, setSuggestedFriends] = useState([]);
  const [friendLookup, setFriendLookup] = useState('');
  const [receiverId, setReceiverId] = useState('');
  const [userSuggestions, setUserSuggestions] = useState([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [lookupFocused, setLookupFocused] = useState(false);
  const [loading, setLoading] = useState(() => Boolean(getStoredUser()));
  const [sending, setSending] = useState(false);
  const [acceptingRequesterId, setAcceptingRequesterId] = useState('');
  const [rejectingRequesterId, setRejectingRequesterId] = useState('');
  const [deletingFriendId, setDeletingFriendId] = useState('');
  const [sendingSuggestionId, setSendingSuggestionId] = useState('');
  const [sendSuccessPulse, setSendSuccessPulse] = useState(false);
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [showRequestsPanel, setShowRequestsPanel] = useState(true);
  const [showAllSuggestions, setShowAllSuggestions] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadFriends = async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [friendsData, incomingData, suggestionsData, feed] = await Promise.all([
        getFriends(user.id),
        getIncomingFriendRequests(user.id),
        getFriendSuggestions(user.id, 8).catch(() => []),
        getFeed(user.id, 0, 50, { initiator: 'Friends:liveStatus' }).catch(() => null),
      ]);
      setFriends(friendsData || []);
      setLiveSessionsByUser(getLiveSessionsByUser(feed?.content));
      setIncomingRequests(incomingData || []);
      setSuggestedFriends(suggestionsData || []);
    } catch (err) {
      setError(err.message || 'Failed to load friends');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFriends();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const query = friendLookup.trim();
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!user || !query || query.length < 2 || uuidPattern.test(query)) {
      setUserSuggestions([]);
      setSearchingUsers(false);
      return undefined;
    }

    let cancelled = false;
    const timeoutId = window.setTimeout(async () => {
      try {
        setSearchingUsers(true);
        const users = await searchUsersByUsername(query);
        if (cancelled) return;
        setUserSuggestions((users || []).filter((candidate) => candidate.id !== user.id));
      } catch {
        if (!cancelled) setUserSuggestions([]);
      } finally {
        if (!cancelled) setSearchingUsers(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [friendLookup, user]);

  const friendIdSet = useMemo(
    () => new Set((friends || []).map((friend) => friend.FriendId)),
    [friends],
  );

  const visibleSuggestions = useMemo(
    () => userSuggestions.filter((candidate) => !friendIdSet.has(candidate.id)),
    [userSuggestions, friendIdSet],
  );

  const visibleFriendSuggestions = useMemo(
    () => (suggestedFriends || []).filter((candidate) => (
      candidate?.userId
      && candidate.userId !== user?.id
      && !friendIdSet.has(candidate.userId)
    )),
    [friendIdSet, suggestedFriends, user?.id],
  );

  const handleSendRequest = async (e) => {
    e.preventDefault();
    if (!user) return;
    const input = friendLookup.trim();
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const resolvedReceiverId = receiverId.trim() || (uuidPattern.test(input) ? input : '');
    if (!resolvedReceiverId) {
      setError('Select a user from suggestions or enter a valid user ID.');
      return;
    }
    try {
      setSending(true);
      setError('');
      setMessage('');
      await sendFriendRequest(user.id, resolvedReceiverId);
      setFriendLookup('');
      setReceiverId('');
      setUserSuggestions([]);
      setSendSuccessPulse(true);
      setMessage('Friend request sent.');
      window.setTimeout(() => setSendSuccessPulse(false), 1400);
      await loadFriends();
    } catch (err) {
      setError(err.message || 'Failed to send friend request');
    } finally {
      setSending(false);
    }
  };

  const handleLookupChange = (value) => {
    setFriendLookup(value);
    setLookupFocused(true);

    const trimmed = value.trim();
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (uuidPattern.test(trimmed)) {
      setReceiverId(trimmed);
      setUserSuggestions([]);
    } else {
      setReceiverId('');
    }
  };

  const handleOpenCandidateProfile = (candidateId) => {
    setLookupFocused(false);
    navigate(`/users/${candidateId}/profile`);
  };

  const handleAcceptRequest = async (requesterId) => {
    if (!user) return;
    try {
      setAcceptingRequesterId(requesterId);
      setError('');
      setMessage('');
      await acceptFriendRequest(user.id, requesterId);
      setMessage('Friend request accepted.');
      await loadFriends();
    } catch (err) {
      setError(err.message || 'Failed to accept friend request');
    } finally {
      setAcceptingRequesterId('');
    }
  };

  const handleRejectRequest = async (requesterId) => {
    if (!user) return;
    try {
      setRejectingRequesterId(requesterId);
      setError('');
      setMessage('');
      await rejectFriendRequest(user.id, requesterId);
      setMessage('Friend request rejected.');
      await loadFriends();
    } catch (err) {
      setError(err.message || 'Failed to reject friend request');
    } finally {
      setRejectingRequesterId('');
    }
  };

  const handleDeleteFriend = async (friendId) => {
    if (!user) return;
    const name = friends.find((friend) => friend.FriendId === friendId)?.username || 'this friend';
    if (!window.confirm(`Remove ${name} from your friends?`)) return;
    try {
      setDeletingFriendId(friendId);
      setError('');
      setMessage('');
      await deleteFriend(user.id, friendId);
      setMessage('Friend removed.');
      await loadFriends();
    } catch (err) {
      setError(err.message || 'Failed to delete friend');
    } finally {
      setDeletingFriendId('');
    }
  };

  const handleSendSuggestionRequest = async (candidate) => {
    if (!user || !candidate?.userId) return;
    try {
      setSendingSuggestionId(candidate.userId);
      setError('');
      setMessage('');
      await sendFriendRequest(user.id, candidate.userId);
      setMessage(`Friend request sent to ${candidate.username || 'user'}.`);
      await loadFriends();
    } catch (err) {
      setError(err.message || 'Failed to send friend request');
    } finally {
      setSendingSuggestionId('');
    }
  };

  const getInitial = (value) => (value || '?').trim().charAt(0).toUpperCase() || '?';

  const avatarStyleFor = (value) => {
    const text = String(value || '');
    let hash = 0;
    for (let i = 0; i < text.length; i += 1) {
      hash = ((hash << 5) - hash) + text.charCodeAt(i);
      hash |= 0;
    }
    const toneIndex = Math.abs(hash) % AVATAR_TONE_STYLES.length;
    return AVATAR_TONE_STYLES[toneIndex];
  };

  const friendPreviewFor = (friendId) => {
    const session = liveSessionsByUser.get(friendId);
    if (session) {
      return {
        status: describeLiveSession(session),
        isPaused: Boolean(session.paused ?? session.pausedAt),
        actionLabel: 'Join session',
        onAction: () => navigate('/feed'),
      };
    }
    return {
      status: '',
      actionLabel: 'View profile',
      onAction: () => navigate(`/users/${friendId}/profile`),
    };
  };

  const suggestionContextFor = (candidate) => {
    const reasons = (Array.isArray(candidate?.reasons) ? candidate.reasons : [])
      .map((reason) => String(reason || '').trim())
      .filter(Boolean);

    const reasonSignals = [];
    if (candidate?.mutualFriends > 0) {
      reasonSignals.push(`${candidate.mutualFriends} mutual connection${candidate.mutualFriends === 1 ? '' : 's'}`);
    }
    if (candidate?.sharedActivityTypes > 0) {
      reasonSignals.push(`${candidate.sharedActivityTypes} shared habit${candidate.sharedActivityTypes === 1 ? '' : 's'}`);
    }
    if (candidate?.interactionCount > 0) {
      reasonSignals.push(`${candidate.interactionCount} recent interaction${candidate.interactionCount === 1 ? '' : 's'}`);
    }
    if (candidate?.recentlyActive) {
      reasonSignals.push('Active in live sessions');
    }

    const fallbackReasonSignals = reasons.length > 0 ? reasons : (
      candidate?.score > 0
        ? [`Momentum alignment score ${candidate.score}`]
        : ['Emerging in your network']
    );

    const reasonLine = (reasonSignals.length > 0 ? reasonSignals : fallbackReasonSignals)
      .slice(0, 2)
      .join(' · ');

    const tags = [];
    if (candidate?.sharedActivityTypes > 0) {
      tags.push({ label: 'Habit overlap', type: 'activity' });
    }
    if (candidate?.recentlyActive) {
      tags.push({ label: 'Study rhythm', type: 'activity' });
    }
    if (candidate?.mutualFriends > 0) {
      tags.push({ label: 'Community pick', type: 'social' });
    }
    if (candidate?.interactionCount > 0) {
      tags.push({ label: 'Shared momentum', type: 'goal' });
    }
    return { reasonLine, tags: tags.slice(0, 2) };
  };

  const MAX_VISIBLE_SUGGESTIONS = 5;
  const displayedSuggestions = showAllSuggestions
    ? visibleFriendSuggestions
    : visibleFriendSuggestions.slice(0, MAX_VISIBLE_SUGGESTIONS);
  const hiddenSuggestionsCount = Math.max(0, visibleFriendSuggestions.length - MAX_VISIBLE_SUGGESTIONS);

  if (!user) {
    return <p>Please log in to manage friendships.</p>;
  }

  return (
    <div className="friends-page">
      <FriendsHeader
        friends={friends}
        incomingRequests={incomingRequests}
        setShowAddPanel={setShowAddPanel}
        setShowRequestsPanel={setShowRequestsPanel}
        showAddPanel={showAddPanel}
        showRequestsPanel={showRequestsPanel}
        visibleFriendSuggestions={visibleFriendSuggestions}
      />
      <div className="friends-divider" />
      {error && <p className="message-error">{error}</p>}
      {message && <p className="message-muted">{message}</p>}
      {loading && <p className="friends-state">Loading friends...</p>}

      {showAddPanel && (
        <AddFriendPanel
          avatarStyleFor={avatarStyleFor}
          friendLookup={friendLookup}
          getInitial={getInitial}
          handleLookupChange={handleLookupChange}
          handleOpenCandidateProfile={handleOpenCandidateProfile}
          handleSendRequest={handleSendRequest}
          lookupFocused={lookupFocused}
          searchingUsers={searchingUsers}
          sendSuccessPulse={sendSuccessPulse}
          sending={sending}
          setLookupFocused={setLookupFocused}
          visibleSuggestions={visibleSuggestions}
        />
      )}

      {incomingRequests.length > 0 && showRequestsPanel && (
        <RequestsPanel
          acceptingRequesterId={acceptingRequesterId}
          avatarStyleFor={avatarStyleFor}
          getInitial={getInitial}
          handleAcceptRequest={handleAcceptRequest}
          handleRejectRequest={handleRejectRequest}
          incomingRequests={incomingRequests}
          rejectingRequesterId={rejectingRequesterId}
        />
      )}

      <DiscoverSection
        loading={loading}
        avatarStyleFor={avatarStyleFor}
        displayedSuggestions={displayedSuggestions}
        getInitial={getInitial}
        handleSendSuggestionRequest={handleSendSuggestionRequest}
        hiddenSuggestionsCount={hiddenSuggestionsCount}
        navigate={navigate}
        sendingSuggestionId={sendingSuggestionId}
        setShowAllSuggestions={setShowAllSuggestions}
        showAllSuggestions={showAllSuggestions}
        suggestionContextFor={suggestionContextFor}
        visibleFriendSuggestions={visibleFriendSuggestions}
      />

      <CircleSection
        loading={loading}
        avatarStyleFor={avatarStyleFor}
        deletingFriendId={deletingFriendId}
        friendPreviewFor={friendPreviewFor}
        friends={friends}
        getInitial={getInitial}
        handleDeleteFriend={handleDeleteFriend}
        navigate={navigate}
      />
    </div>
  );
};

export default Friends;
