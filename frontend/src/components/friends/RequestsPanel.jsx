import PropTypes from 'prop-types';

const RequestsPanel = ({
  acceptingRequesterId,
  avatarStyleFor,
  getInitial,
  handleAcceptRequest,
  handleRejectRequest,
  incomingRequests,
  rejectingRequesterId,
}) => (
  <section className="friends-section-card friends-section-card--requests">
    <div className="friends-section-head">
      <div>
        <p className="friends-section-kicker">REQUESTS</p>
        <h2>Incoming Requests</h2>
        <p className="friends-section-subtitle">Respond to pending invites from people who want to connect.</p>
      </div>
    </div>
    <div className="friends-list">
      {incomingRequests.map((request) => {
        const username = request.requesterUsername || 'Unknown user';
        return (
          <article key={`${request.requesterId}-${request.createdAt || ''}`} className="friend-row-card">
            <div className="friend-row-main">
              <div
                className="friend-avatar"
                style={avatarStyleFor(username)}
                aria-hidden="true"
              >
                {getInitial(username)}
              </div>
              <div>
                <p className="friend-name">{username}</p>
                <p className="friend-meta">Sent you a friend request</p>
              </div>
            </div>
            <div className="friend-row-actions">
              <button
                type="button"
                className="compact-button friends-primary-action"
                disabled={
                  acceptingRequesterId === request.requesterId
                  || rejectingRequesterId === request.requesterId
                }
                onClick={() => handleAcceptRequest(request.requesterId)}
              >
                {acceptingRequesterId === request.requesterId ? 'Accepting...' : 'Accept'}
              </button>
              <button
                type="button"
                className="compact-button friends-secondary-action"
                disabled={
                  acceptingRequesterId === request.requesterId
                  || rejectingRequesterId === request.requesterId
                }
                onClick={() => handleRejectRequest(request.requesterId)}
              >
                {rejectingRequesterId === request.requesterId ? 'Rejecting...' : 'Reject'}
              </button>
            </div>
          </article>
        );
      })}
    </div>
  </section>
);

RequestsPanel.propTypes = {
  acceptingRequesterId: PropTypes.any,
  avatarStyleFor: PropTypes.func,
  getInitial: PropTypes.func,
  handleAcceptRequest: PropTypes.func,
  handleRejectRequest: PropTypes.func,
  incomingRequests: PropTypes.any,
  rejectingRequesterId: PropTypes.any,
};

export default RequestsPanel;
