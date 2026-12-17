import { useCallback, useEffect, useRef, useState } from 'react';
import {
  decideSessionJoinRequest,
  getIncomingSessionJoinRequests,
  getSessionRoomMessages,
  getSessionRoomState,
  markAllNotificationsRead,
  postSessionRoomMessage,
} from '../lib/api';
import { normalizeRoomMessages } from '../lib/homeHelpers';
import { subscribeRoomStream } from '../lib/roomStream';

/**
 * State, polling and handlers for the host's live-session room panel
 * (join requests, participants and chat). Resets whenever the live session changes.
 */
const useRoomPanel = ({ user, liveSession }) => {
  const [roomPanelOpen, setRoomPanelOpen] = useState(false);
  const [roomPanelLoading, setRoomPanelLoading] = useState(false);
  const [roomPanelError, setRoomPanelError] = useState('');
  const [roomPanelTab, setRoomPanelTab] = useState('requests');
  const [incomingJoinRequests, setIncomingJoinRequests] = useState([]);
  const [roomState, setRoomState] = useState(null);
  const [streamLive, setStreamLive] = useState(false);
  const [roomMessages, setRoomMessages] = useState([]);
  const [roomMessageDraft, setRoomMessageDraft] = useState('');
  const [sendingRoomMessage, setSendingRoomMessage] = useState(false);
  const [decidingJoinRequestId, setDecidingJoinRequestId] = useState('');
  const roomPanelChatListRef = useRef(null);
  const roomPanelMessageInputRef = useRef(null);

  useEffect(() => {
    setRoomPanelOpen(false);
    setRoomPanelLoading(false);
    setRoomPanelError('');
    setRoomPanelTab('requests');
    setIncomingJoinRequests([]);
    setRoomState(null);
    setRoomMessages([]);
    setRoomMessageDraft('');
    setSendingRoomMessage(false);
    setDecidingJoinRequestId('');
  }, [liveSession?.id]);

  const loadPendingJoinRequestCount = useCallback(async (options = {}) => {
    const { silent = false } = options;
    if (!user?.id || !liveSession?.id) return;

    try {
      const incoming = await getIncomingSessionJoinRequests(user.id, liveSession.id, {
        initiator: 'Home:joinRequestPoll',
      });
      setIncomingJoinRequests(Array.isArray(incoming) ? incoming : []);
    } catch (err) {
      if (!silent || roomPanelOpen) {
        setRoomPanelError(err.message || 'Failed to load incoming join requests');
      }
    }
  }, [liveSession?.id, roomPanelOpen, user?.id]);

  const loadRoomBadgeState = useCallback(async (options = {}) => {
    const { silent = false } = options;
    if (!user?.id || !liveSession?.id) return;

    await loadPendingJoinRequestCount({ silent });
  }, [liveSession?.id, loadPendingJoinRequestCount, user?.id]);

  const loadRoomPanelData = useCallback(async (options = {}) => {
    const { silent = false } = options;
    if (!user?.id || !liveSession?.id) return;

    if (!silent) {
      setRoomPanelLoading(true);
    }

    try {
      setRoomPanelError('');
      const [incoming, room, messagesPage] = await Promise.all([
        getIncomingSessionJoinRequests(user.id, liveSession.id, { initiator: 'Home:roomPanelPoll' }),
        getSessionRoomState(user.id, liveSession.id, { initiator: 'Home:roomPanelPoll' }),
        getSessionRoomMessages(user.id, liveSession.id, 0, 50, { initiator: 'Home:roomPanelPoll' }),
      ]);
      setIncomingJoinRequests(Array.isArray(incoming) ? incoming : []);
      setRoomState(room || null);
      setRoomMessages(normalizeRoomMessages(messagesPage));
    } catch (err) {
      if (!silent || roomPanelOpen) {
        setRoomPanelError(err.message || 'Failed to load room panel');
      }
    } finally {
      if (!silent) {
        setRoomPanelLoading(false);
      }
    }
  }, [liveSession?.id, roomPanelOpen, user?.id]);

  const handleJoinRequestDecision = async (requestId, decision) => {
    if (!user?.id || !liveSession?.id || !requestId) return;
    try {
      setDecidingJoinRequestId(requestId);
      setRoomPanelError('');
      await decideSessionJoinRequest(user.id, liveSession.id, requestId, decision);
      await loadRoomPanelData({ silent: true });
    } catch (err) {
      setRoomPanelError(err.message || 'Failed to update join request');
    } finally {
      setDecidingJoinRequestId('');
    }
  };

  const handleSendRoomPanelMessage = async (event) => {
    event.preventDefault();
    if (!user?.id || !liveSession?.id) return;

    const content = roomMessageDraft.trim();
    if (!content) return;

    try {
      setSendingRoomMessage(true);
      setRoomPanelError('');
      const created = await postSessionRoomMessage(user.id, liveSession.id, content);
      setRoomMessages((prev) => normalizeRoomMessages([...prev, created]));
      setRoomMessageDraft('');
    } catch (err) {
      setRoomPanelError(err.message || 'Failed to send room message');
    } finally {
      setSendingRoomMessage(false);
      window.requestAnimationFrame(() => {
        roomPanelMessageInputRef.current?.focus();
      });
    }
  };

  const roomParticipants = Array.isArray(roomState?.participants) ? roomState.participants : [];
  const roomHost = roomState?.host || null;
  const pendingRequestCount = incomingJoinRequests.length;
  const roomMemberCount = roomParticipants.length + (roomHost ? 1 : 0);
  const roomPanelParticipants = [
    ...(roomHost ? [{ ...roomHost, roleLabel: 'Host', roleKey: 'host' }] : []),
    ...roomParticipants.map((participant) => ({ ...participant, roleLabel: 'Participant', roleKey: 'participant' })),
  ];
  const roomAlertBadgeCount = pendingRequestCount;
  const openRoomPanel = () => {
    if (!roomPanelOpen) {
      setRoomPanelTab(pendingRequestCount > 0 ? 'requests' : 'chat');
    }
    setRoomPanelOpen(true);
  };

  useEffect(() => {
    if (!liveSession?.id || !user?.id) return undefined;

    if (roomPanelOpen) {
      void loadRoomPanelData();
    } else {
      void loadRoomBadgeState({ silent: true });
    }

    const poll = () => {
      if (document.visibilityState !== 'visible') return;
      if (roomPanelOpen) {
        void loadRoomPanelData({ silent: true });
      } else {
        void loadRoomBadgeState({ silent: true });
      }
    };

    const intervalId = window.setInterval(poll, streamLive ? 30000 : 5000);
    const handleFocus = () => poll();
    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, [liveSession?.id, loadRoomBadgeState, loadRoomPanelData, roomPanelOpen, streamLive, user?.id]);

  // Push updates: new chat messages and membership changes show up without waiting for a poll.
  useEffect(() => {
    if (!liveSession?.id || !user?.id) return undefined;
    return subscribeRoomStream(liveSession.id, user.id, {
      onStatus: setStreamLive,
      onMessage: (message) => setRoomMessages((prev) => normalizeRoomMessages([...prev, message])),
      onState: () => {
        if (roomPanelOpen) void loadRoomPanelData({ silent: true });
        else void loadRoomBadgeState({ silent: true });
      },
    });
  }, [liveSession?.id, loadRoomBadgeState, loadRoomPanelData, roomPanelOpen, user?.id]);

  useEffect(() => {
    if (!roomPanelOpen || roomPanelTab !== 'chat') return undefined;
    const node = roomPanelChatListRef.current;
    if (!node) return undefined;
    const frame = window.requestAnimationFrame(() => {
      node.scrollTop = node.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [roomMessages, roomPanelOpen, roomPanelTab]);

  useEffect(() => {
    if (!roomPanelOpen || roomPanelTab !== 'chat' || !liveSession?.id || !user?.id) return undefined;

    let cancelled = false;

    const clearHostRoomNotifications = async () => {
      try {
        await markAllNotificationsRead(user.id, {
          scope: 'HOST_ROOM',
          resourceId: liveSession.id,
        });
        if (cancelled) return;
      } catch (err) {
        if (cancelled) return;
        setRoomPanelError(err.message || 'Failed to clear room notifications');
      }
    };

    void clearHostRoomNotifications();

    return () => {
      cancelled = true;
    };
  }, [liveSession?.id, roomPanelOpen, roomPanelTab, user?.id]);

  return {
    roomPanelOpen,
    setRoomPanelOpen,
    roomPanelLoading,
    roomPanelError,
    roomPanelTab,
    setRoomPanelTab,
    incomingJoinRequests,
    roomMessages,
    roomMessageDraft,
    setRoomMessageDraft,
    sendingRoomMessage,
    decidingJoinRequestId,
    roomPanelChatListRef,
    roomPanelMessageInputRef,
    handleJoinRequestDecision,
    handleSendRoomPanelMessage,
    pendingRequestCount,
    roomMemberCount,
    roomPanelParticipants,
    roomAlertBadgeCount,
    openRoomPanel,
  };
};

export default useRoomPanel;
