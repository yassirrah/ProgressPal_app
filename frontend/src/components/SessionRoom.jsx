import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  enterSessionRoom,
  getSessionRoomMessages,
  getSessionRoomState,
  getStoredUser,
  kickSessionRoomParticipant,
  leaveSessionRoom,
  postSessionRoomMessage,
} from '../lib/api';
import { subscribeRoomStream } from '../lib/roomStream';
import { toInitials } from '../lib/text';
import StudyRoomScene from './room/StudyRoomScene';
import '../styles/session-room.css';
import { imageSrc } from '../lib/imageSrc';

const normalizeRoomMessages = (payload) => {
  const rows = Array.isArray(payload?.content) ? payload.content : (Array.isArray(payload) ? payload : []);
  const deduped = Array.from(new Map(rows.map((message) => [message.id, message])).values());
  deduped.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  return deduped;
};

const formatClock = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const parseTimestamp = (value) => {
  if (!value) return null;
  const date = new Date(value);
  const ms = date.getTime();
  return Number.isNaN(ms) ? null : ms;
};

const formatDurationHms = (totalSeconds) => {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '00:00:00';
  const seconds = Math.floor(totalSeconds);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const formatVisibilityLabel = (value) => {
  if (!value) return '';
  const raw = String(value).trim();
  if (!raw) return '';
  return `${raw.charAt(0)}${raw.slice(1).toLowerCase()}`;
};

const ROOM_ERROR_COPY = {
  unauthorized: { title: 'Please sign in again', body: 'Your session expired. Sign in again to rejoin this room.' },
  forbidden: { title: 'This room is invite-only', body: 'Ask the host to accept your join request from the feed, then come back.' },
  kicked: { title: 'You were removed from this room', body: 'The host removed you. Your linked study session has ended.' },
  'not-live': { title: 'This session has ended', body: 'The room closes when the host ends the session.' },
};

const SessionRoom = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useMemo(() => getStoredUser(), []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [errorKind, setErrorKind] = useState('');
  const [pollError, setPollError] = useState('');
  const [roomState, setRoomState] = useState(null);
  const [streamLive, setStreamLive] = useState(false);
  const [messages, setMessages] = useState([]);
  const [messageDraft, setMessageDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sceneVisible, setSceneVisible] = useState(true);
  const [notice, setNotice] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [clockNow, setClockNow] = useState(Date.now());
  const chatListRef = useRef(null);
  const messageInputRef = useRef(null);

  const loadRoom = useCallback(async (options = {}) => {
    const { silent = false } = options;
    if (!user?.id || !sessionId) return;

    if (!silent) {
      setLoading(true);
      setError('');
      setErrorKind('');
    }

    try {
      const [room, messagePage] = await Promise.all([
        getSessionRoomState(user.id, sessionId, { initiator: 'SessionRoom:loadRoom' }),
        getSessionRoomMessages(user.id, sessionId, 0, 80, { initiator: 'SessionRoom:loadRoom' }),
      ]);
      setRoomState(room || null);
      // Merge, don't replace: a pushed message can arrive while this older copy is still loading.
      setMessages((prev) => normalizeRoomMessages([
        ...prev.filter((entry) => String(entry.sessionId) === String(sessionId)),
        ...normalizeRoomMessages(messagePage),
      ]));
      setError('');
      setErrorKind('');
      setPollError('');
    } catch (err) {
      const message = err.message || 'Failed to load room';
      if (silent) {
        const lost = message.toLowerCase();
        if (lost.includes('cannot access') || lost.includes('forbidden')) {
          // Access was taken away while we were in the room (the host removed us).
          setRoomState(null);
          setErrorKind('kicked');
          return;
        }
        setPollError((prev) => (prev === message ? prev : message));
        return;
      }
      const normalized = message.toLowerCase();
      if (normalized.includes('unauthorized')) {
        setErrorKind('unauthorized');
      } else if (normalized.includes('forbidden') || normalized.includes('cannot access') || normalized.includes('not allowed')) {
        setErrorKind('forbidden');
      } else if (normalized.includes('not live') || normalized.includes('ended') || normalized.includes('conflict')) {
        setErrorKind('not-live');
      } else {
        setErrorKind('generic');
      }
      setError(message);
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [sessionId, user?.id]);

  useEffect(() => {
    if (!user?.id || !sessionId) return;
    let cancelled = false;
    (async () => {
      // Entering first lets a participant who left come back, and starts their linked session so
      // their time counts. It is a no-op for the host and fails harmlessly for outsiders.
      try {
        await enterSessionRoom(user.id, sessionId);
      } catch {
        // loadRoom below reports forbidden or ended rooms
      }
      if (!cancelled) await loadRoom();
    })();
    return () => { cancelled = true; };
  }, [loadRoom, sessionId, user?.id]);

  useEffect(() => {
    if (!user?.id || !sessionId) return undefined;

    const poll = () => {
      if (document.visibilityState !== 'visible') return;
      void loadRoom({ silent: true });
    };

    // Polling is the fallback: fast when the push stream is down, only a safety net when it is up.
    const intervalId = window.setInterval(poll, streamLive ? 30000 : 5000);
    const handleFocus = () => poll();
    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, [loadRoom, sessionId, streamLive, user?.id]);

  const isHost = Boolean(roomState?.host?.id) && String(roomState.host.id) === String(user?.id);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(''), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!user?.id || !sessionId) return undefined;
    return subscribeRoomStream(sessionId, user.id, {
      onJoined: (joiner) => {
        if (joiner?.id && String(joiner.id) !== String(user.id)) {
          setNotice(`${joiner.username || 'Someone'} joined the room`);
        }
      },
      onLeft: ({ userId: leftId } = {}) => {
        if (leftId && String(leftId) === String(user.id)) return;
        void loadRoom({ silent: true });
      },
      onKicked: ({ userId: kickedId } = {}) => {
        if (String(kickedId) !== String(user.id)) return;
        setRoomState(null);
        setErrorKind('kicked');
      },
      onStatus: setStreamLive,
      onMessage: (message) => setMessages((prev) => normalizeRoomMessages([...prev, message])),
      onState: () => { void loadRoom({ silent: true }); },
      onEnded: () => { void loadRoom({ silent: true }); },
    });
  }, [loadRoom, sessionId, user?.id]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setClockNow(Date.now());
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    const node = chatListRef.current;
    if (!node) return undefined;
    const frame = window.requestAnimationFrame(() => {
      node.scrollTop = node.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages]);

  const handleLeave = async () => {
    if (!user?.id || !sessionId || leaving) return;
    try {
      setLeaving(true);
      await leaveSessionRoom(user.id, sessionId);
      navigate('/feed');
    } catch (err) {
      setError(err.message || 'Failed to leave room');
      setLeaving(false);
    }
  };

  const handleKick = async (participant) => {
    if (!user?.id || !sessionId) return;
    try {
      await kickSessionRoomParticipant(user.id, sessionId, participant.id);
      setNotice(`${participant.username || 'Participant'} was removed`);
      void loadRoom({ silent: true });
    } catch (err) {
      setError(err.message || 'Failed to remove participant');
    }
  };

  const handleSendMessage = async (event) => {
    event.preventDefault();
    if (!user?.id || !sessionId) return;

    const content = messageDraft.trim();
    if (!content) return;

    try {
      setSending(true);
      setError('');
      setErrorKind('');
      const created = await postSessionRoomMessage(user.id, sessionId, content);
      setMessages((prev) => normalizeRoomMessages([...prev, created]));
      setMessageDraft('');
    } catch (err) {
      const message = err.message || 'Failed to send room message';
      const normalized = message.toLowerCase();
      if (normalized.includes('unauthorized')) {
        setErrorKind('unauthorized');
      } else if (normalized.includes('forbidden')) {
        setErrorKind('forbidden');
      } else if (normalized.includes('not live') || normalized.includes('ended') || normalized.includes('conflict')) {
        setErrorKind('not-live');
      } else {
        setErrorKind('generic');
      }
      setError(message);
    } finally {
      setSending(false);
      window.requestAnimationFrame(() => {
        messageInputRef.current?.focus();
      });
    }
  };

  if (!user) {
    return <p>Please log in to access session rooms.</p>;
  }

  const participants = Array.isArray(roomState?.participants) ? roomState.participants : [];
  const hasLiveRoomUi = Boolean(roomState);
  const roomLive = roomState?.live !== false;
  const cameFromHome = location.state?.from === 'home';
  const routeContext = location.state?.sessionContext || {};
  const hostName = roomState?.host?.username || routeContext.hostName || 'Host';
  const activityName = roomState?.activityTypeName || routeContext.activityName || 'Session';
  const roomTitle = `${hostName}${hostName.endsWith('s') ? '\'' : '\'s'} ${activityName}`;
  const startedAtRaw = roomState?.startedAt || routeContext.startedAt || null;
  const startedAtMs = parseTimestamp(startedAtRaw);
  const pausedAtMs = parseTimestamp(roomState?.pausedAt);
  const pausedSeconds = Number(roomState?.pausedDurationSeconds) || 0;
  const isPaused = pausedAtMs != null;
  const elapsedSeconds = startedAtMs
    ? Math.max(0, Math.floor(((pausedAtMs ?? clockNow) - startedAtMs) / 1000) - pausedSeconds)
    : null;
  const elapsedLabel = elapsedSeconds != null ? formatDurationHms(elapsedSeconds) : '--:--:--';
  const startedLabel = startedAtMs
    ? new Date(startedAtMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';
  const participantsCount = participants.length + (roomState?.host || routeContext.hostName ? 1 : 0);
  const visibilityLabel = formatVisibilityLabel(roomState?.visibility || routeContext.visibility);

  return (
    <div className="session-room-page">
      <div className="session-room-head">
        <div className="session-room-head-main">
          <h1>{hasLiveRoomUi ? roomTitle : 'Session room'}</h1>
          <p className="session-room-status-line">
            <span className={`session-room-live-pill${roomLive && hasLiveRoomUi ? ' is-live' : ''}${isPaused ? ' is-paused' : ''}`}>
              {!hasLiveRoomUi ? 'Unavailable' : isPaused ? 'Paused' : roomLive ? 'Live' : 'Offline'}
            </span>
            {startedLabel ? <span>Started {startedLabel}</span> : null}
            {hasLiveRoomUi ? <span>{participantsCount} participant{participantsCount === 1 ? '' : 's'}</span> : null}
            {visibilityLabel ? <span>{visibilityLabel}</span> : null}
          </p>
        </div>
        <div className="session-room-head-actions">
          {hasLiveRoomUi && !isHost && (
            <button
              type="button"
              className="session-room-leave-button"
              onClick={handleLeave}
              disabled={leaving}
            >
              {leaving ? 'Leaving...' : 'Leave room'}
            </button>
          )}
          <button
            type="button"
            className="session-room-back-link"
            onClick={() => navigate(cameFromHome ? '/' : '/feed')}
          >
            &larr; {cameFromHome ? 'Home' : 'Feed'}
          </button>
        </div>
      </div>

      {loading && <p className="message-muted">Loading room...</p>}
      {!loading && !hasLiveRoomUi && errorKind && (
        <section className="session-room-empty">
          <h2>{ROOM_ERROR_COPY[errorKind]?.title || 'Room unavailable'}</h2>
          <p>{ROOM_ERROR_COPY[errorKind]?.body || error}</p>
          <button type="button" className="secondary-button" onClick={() => navigate('/feed')}>
            Back to feed
          </button>
        </section>
      )}

      {!loading && hasLiveRoomUi && (
        <>
          {(pollError || error) && <p className="message-error">{pollError || error}</p>}
          {notice && <p className="session-room-notice" role="status">{notice}</p>}
          {!isHost && (
            <p className="message-muted">Your time here counts as your own study session until you leave.</p>
          )}
          <section className={`session-room-timer-strip${isPaused ? ' is-paused' : ''}`} aria-live="polite">
            <span className="session-room-timer-label">
              <span className="session-room-timer-indicator" aria-hidden="true" />
              {isPaused ? 'Paused at' : 'Focused for'}
            </span>
            <strong className="session-room-timer-value">{elapsedLabel}</strong>
          </section>

          <section className="session-room-scene-card" aria-label="Study room">
            <div className="session-room-scene-head">
              <h2>The library</h2>
              <button
                type="button"
                className="session-room-scene-toggle"
                onClick={() => setSceneVisible((visible) => !visible)}
                aria-expanded={sceneVisible}
              >
                {sceneVisible ? 'Hide room view' : 'Show room view'}
              </button>
            </div>
            {sceneVisible && (
              <StudyRoomScene
                userId={user.id}
                username={user.username}
                sessionId={sessionId}
                hostId={roomState?.host?.id}
                messages={messages}
                elapsedLabel={elapsedLabel}
                paused={isPaused}
              />
            )}
          </section>

          <div className="session-room-grid">
            <section className="session-room-card session-room-card--participants">
              <h2>Participants</h2>
              {!roomState?.host && participants.length === 0 ? (
                <p className="message-muted">No participant data available.</p>
              ) : (
                <ul className="session-room-participants">
                  {roomState?.host && (
                    <li>
                      <div className="session-room-participant-main">
                        {roomState.host.profileImage ? (
                          <img
                            src={imageSrc(roomState.host.profileImage)}
                            alt={`${roomState.host.username || 'Host'} avatar`}
                            className="session-room-avatar"
                          />
                        ) : (
                          <span className="session-room-avatar session-room-avatar--fallback" aria-hidden="true">
                            {toInitials(roomState.host.username || 'Host')}
                          </span>
                        )}
                        <strong>{roomState.host.username || 'Host'}</strong>
                      </div>
                      <span className="session-room-role-badge host">Host</span>
                    </li>
                  )}
                  {participants.map((participant) => (
                    <li key={participant.id}>
                      <div className="session-room-participant-main">
                        {participant.profileImage ? (
                          <img
                            src={imageSrc(participant.profileImage)}
                            alt={`${participant.username || 'Participant'} avatar`}
                            className="session-room-avatar"
                          />
                        ) : (
                          <span className="session-room-avatar session-room-avatar--fallback" aria-hidden="true">
                            {toInitials(participant.username || 'Participant')}
                          </span>
                        )}
                        <strong>{participant.username || 'Participant'}</strong>
                      </div>
                      <span className="session-room-role-badge">Participant</span>
                      {isHost && (
                        <button
                          type="button"
                          className="session-room-kick-button"
                          onClick={() => handleKick(participant)}
                          aria-label={`Remove ${participant.username || 'participant'}`}
                        >
                          Remove
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                className="session-room-invite-button"
                onClick={() => navigate('/friends')}
              >
                Invite a friend +
              </button>
            </section>

            <section className="session-room-card session-room-card--chat">
              <h2>Room Chat</h2>
              <div className="session-room-chat-list" aria-live="polite" ref={chatListRef}>
                {messages.length === 0 ? (
                  <p className="message-muted">No messages yet.</p>
                ) : (
                  messages.map((message) => {
                    const messageOwnerId = message.senderId ?? message.userId ?? message.authorId ?? null;
                    const messageSenderName = message.senderUsername || message.username || message.authorUsername || 'User';
                    const isOwn = String(messageOwnerId) === String(user.id)
                      || (!messageOwnerId && messageSenderName === user.username);

                    return (
                      <article
                        key={message.id}
                        className={`session-room-chat-item${isOwn ? ' own' : ''}`}
                      >
                        <div className="session-room-chat-meta">
                          <strong>{isOwn ? (user.username || 'You') : messageSenderName}</strong>
                          <span>{formatClock(message.createdAt)}</span>
                        </div>
                        <div className="session-room-chat-bubble">
                          <p className="session-room-chat-text">{message.content}</p>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>

              <form className="session-room-composer" onSubmit={handleSendMessage}>
                <input
                  type="text"
                  ref={messageInputRef}
                  maxLength={1000}
                  value={messageDraft}
                  onChange={(event) => setMessageDraft(event.target.value)}
                  placeholder={roomLive ? 'Write a message...' : 'Room is not live'}
                  disabled={!roomLive}
                />
                <button
                  type="submit"
                  className="compact-button"
                  disabled={!roomLive || sending || !messageDraft.trim()}
                >
                  {sending ? 'Sending...' : 'Send'}
                </button>
              </form>
            </section>
          </div>
        </>
      )}
    </div>
  );
};

export default SessionRoom;
