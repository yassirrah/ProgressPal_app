import { useCallback, useEffect, useState } from 'react';
import { getOutgoingSessionJoinRequests, submitSessionJoinRequest } from '../lib/api';

/**
 * Your requests to join other people's live sessions. Polls while there is a session you could join,
 * so an accepted request turns into "Enter Room" without a reload.
 */
export default function useJoinRequests({ currentUser, hasJoinableLiveCards, onSent, onError }) {
  const [outgoingJoinRequestsBySession, setOutgoingJoinRequestsBySession] = useState({});
  const [joinRequestSubmittingBySession, setJoinRequestSubmittingBySession] = useState({});

  const loadOutgoingJoinRequests = useCallback(async () => {
    if (!currentUser?.id) {
      setOutgoingJoinRequestsBySession({});
      return;
    }
    try {
      const outgoing = await getOutgoingSessionJoinRequests(currentUser.id, { liveOnly: true }, { initiator: 'Feed:outgoingJoinRequests' });
      const next = {};
      (Array.isArray(outgoing) ? outgoing : []).forEach((request) => {
        if (!request?.sessionId) return;
        next[request.sessionId] = request;
      });
      setOutgoingJoinRequestsBySession(next);
    } catch {
      // Keep feed usable on transient polling failures.
    }
  }, [currentUser?.id]);

  useEffect(() => {
    if (!currentUser?.id) return undefined;

    if (!hasJoinableLiveCards) {
      setOutgoingJoinRequestsBySession({});
      return undefined;
    }

    const refreshStatuses = () => {
      if (document.visibilityState !== 'visible') return;
      void loadOutgoingJoinRequests();
    };

    refreshStatuses();
    const intervalId = window.setInterval(refreshStatuses, 5000);
    const handleFocus = () => refreshStatuses();
    const handleVisibility = () => refreshStatuses();
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [currentUser?.id, hasJoinableLiveCards, loadOutgoingJoinRequests]);

  const handleSubmitJoinRequest = async (item) => {
    if (!currentUser?.id || !item?.id) return;
    if (joinRequestSubmittingBySession[item.id]) return;

    try {
      setJoinRequestSubmittingBySession((prev) => ({ ...prev, [item.id]: true }));
      onError('');
      const created = await submitSessionJoinRequest(currentUser.id, item.id);
      if (created?.sessionId) {
        setOutgoingJoinRequestsBySession((prev) => ({ ...prev, [created.sessionId]: created }));
      }
      onSent(item);
    } catch (err) {
      onError(err.message || 'Failed to submit join request');
      void loadOutgoingJoinRequests();
    } finally {
      setJoinRequestSubmittingBySession((prev) => ({ ...prev, [item.id]: false }));
    }
  };

  const getJoinRequestStatus = (sessionId) => (
    String(outgoingJoinRequestsBySession[sessionId]?.status || '').toUpperCase()
  );

  return { joinRequestSubmittingBySession, getJoinRequestStatus, handleSubmitJoinRequest };
}
