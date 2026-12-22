import PropTypes from 'prop-types';
import { formatRoomClock } from '../../lib/homeHelpers';
import { toInitials } from '../../lib/text';
import { imageSrc } from '../../lib/imageSrc';

const RoomPanel = ({
  memberCount,
  pendingCount,
  activeTab,
  onTabChange,
  onClose,
  error,
  loading,
  joinRequests,
  decidingRequestId,
  onDecideRequest,
  participants,
  messages,
  currentUserId,
  chatListRef,
  messageInputRef,
  draft,
  onDraftChange,
  sendingMessage,
  onSendMessage,
}) => (
  <aside className="home-room-panel" aria-label="Live room panel">
    <div className="home-room-panel-head">
      <div className="home-room-panel-head-main">
        <p className="friends-section-kicker">ROOM PANEL</p>
        <h2>Session Room</h2>
        <p className="home-room-panel-summary">
          <span>{memberCount} member{memberCount === 1 ? '' : 's'}</span>
          <span>{pendingCount} pending request{pendingCount === 1 ? '' : 's'}</span>
        </p>
      </div>
      <button
        type="button"
        className="secondary-button compact-button"
        onClick={() => onClose()}
      >
        Close
      </button>
    </div>

    <div className="home-room-panel-tabs" role="tablist" aria-label="Session room sections">
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'requests'}
        className={`home-room-panel-tab${activeTab === 'requests' ? ' active' : ''}`}
        onClick={() => onTabChange('requests')}
      >
        Requests
        {pendingCount > 0 && <span className="home-room-panel-tab-count">{pendingCount}</span>}
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'participants'}
        className={`home-room-panel-tab${activeTab === 'participants' ? ' active' : ''}`}
        onClick={() => onTabChange('participants')}
      >
        Participants
        {memberCount > 0 && <span className="home-room-panel-tab-count home-room-panel-tab-count--participants">{memberCount}</span>}
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'chat'}
        className={`home-room-panel-tab${activeTab === 'chat' ? ' active' : ''}`}
        onClick={() => onTabChange('chat')}
      >
        Chat
      </button>
    </div>

    <div className="home-room-panel-body">
      {error && <p className="message-error">{error}</p>}
      {loading && <p className="message-muted">Loading room panel...</p>}

      {!loading && (
        <div className={`home-room-panel-tab-content${activeTab === 'chat' ? ' home-room-panel-tab-content--chat' : ''}`}>
          {activeTab === 'requests' && (
            <section className="home-room-panel-section home-room-panel-section--requests">
              <h3>Pending Requests</h3>
              {joinRequests.length === 0 ? (
                <p className="home-room-empty-muted">No pending join requests right now.</p>
              ) : (
                <div className="home-room-request-list">
                  {joinRequests.map((request) => (
                    <article key={request.id} className="home-room-request-item">
                      <div className="home-room-request-meta">
                        <p>{request.requesterUsername || 'User'}</p>
                        <span>Requested {formatRoomClock(request.createdAt)}</span>
                      </div>
                      <div className="home-room-request-actions">
                        <button
                          type="button"
                          className="compact-button"
                          onClick={() => onDecideRequest(request.id, 'ACCEPT')}
                          disabled={decidingRequestId === request.id}
                        >
                          {decidingRequestId === request.id ? 'Saving...' : 'Accept'}
                        </button>
                        <button
                          type="button"
                          className="compact-button secondary-button"
                          onClick={() => onDecideRequest(request.id, 'REJECT')}
                          disabled={decidingRequestId === request.id}
                        >
                          Reject
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'participants' && (
            <section className="home-room-panel-section">
              <h3>Participants</h3>
              {participants.length === 0 ? (
                <p className="home-room-empty-muted">No participants available yet.</p>
              ) : (
                <ul className="home-room-participant-list">
                  {participants.map((participant) => (
                    <li key={`${participant.roleKey}-${participant.id}`}>
                      <div className="home-room-participant-main">
                        {participant.profileImage ? (
                          <img
                            src={imageSrc(participant.profileImage)}
                            alt={`${participant.username || participant.roleLabel} avatar`}
                            className="home-room-avatar"
                          />
                        ) : (
                          <span className="home-room-avatar home-room-avatar--fallback" aria-hidden="true">
                            {toInitials(participant.username || participant.roleLabel)}
                          </span>
                        )}
                        <strong>{participant.username || participant.roleLabel}</strong>
                      </div>
                      <span className={`home-room-role-badge${participant.roleKey === 'host' ? ' host' : ''}`}>
                        {participant.roleLabel}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {activeTab === 'chat' && (
            <section className="home-room-panel-section home-room-panel-section--chat">
              <h3>Room Chat</h3>
              <div className="home-room-chat-shell">
                <div className="home-room-chat-list" aria-live="polite" ref={chatListRef}>
                  {messages.length === 0 ? (
                    <p className="home-room-empty-muted">No room messages yet.</p>
                  ) : (
                    messages.map((message, index) => {
                      const previous = messages[index - 1];
                      const startsGroup = !previous || previous.senderId !== message.senderId;
                      return (
                        <article
                          key={message.id}
                          className={`home-room-chat-item${message.senderId === currentUserId ? ' own' : ''}${startsGroup ? ' group-start' : ''}`}
                        >
                          {startsGroup && (
                            <div className="home-room-chat-head">
                              <strong>{message.senderUsername || 'User'}</strong>
                              <span>{formatRoomClock(message.createdAt)}</span>
                            </div>
                          )}
                          <p>{message.content}</p>
                        </article>
                      );
                    })
                  )}
                </div>
                <form className="home-room-chat-composer" onSubmit={onSendMessage}>
                  <input
                    type="text"
                    ref={messageInputRef}
                    maxLength={1000}
                    value={draft}
                    onChange={(event) => onDraftChange(event.target.value)}
                    placeholder="Write a message..."
                  />
                  <button
                    type="submit"
                    className="compact-button"
                    disabled={sendingMessage || !draft.trim()}
                  >
                    {sendingMessage ? 'Sending...' : 'Send'}
                  </button>
                </form>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  </aside>
);

RoomPanel.propTypes = {
  memberCount: PropTypes.number.isRequired,
  pendingCount: PropTypes.number.isRequired,
  activeTab: PropTypes.oneOf(['requests', 'participants', 'chat']).isRequired,
  onTabChange: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  error: PropTypes.string,
  loading: PropTypes.bool,
  joinRequests: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    requesterUsername: PropTypes.string,
    createdAt: PropTypes.string,
  })).isRequired,
  decidingRequestId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onDecideRequest: PropTypes.func.isRequired,
  participants: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    roleKey: PropTypes.string,
    roleLabel: PropTypes.string,
    username: PropTypes.string,
    profileImage: PropTypes.string,
  })).isRequired,
  messages: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    senderId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    senderUsername: PropTypes.string,
    content: PropTypes.string,
    createdAt: PropTypes.string,
  })).isRequired,
  currentUserId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  chatListRef: PropTypes.shape({ current: PropTypes.any }),
  messageInputRef: PropTypes.shape({ current: PropTypes.any }),
  draft: PropTypes.string,
  onDraftChange: PropTypes.func.isRequired,
  sendingMessage: PropTypes.bool,
  onSendMessage: PropTypes.func.isRequired,
};

RoomPanel.defaultProps = {
  error: '',
  loading: false,
  decidingRequestId: null,
  currentUserId: null,
  chatListRef: null,
  messageInputRef: null,
  draft: '',
  sendingMessage: false,
};

export default RoomPanel;
