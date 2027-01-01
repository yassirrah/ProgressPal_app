import PropTypes from 'prop-types';
import { formatRelativeFromNow } from '../../lib/friendsHelpers';

const CircleSection = ({
  loading,
  avatarStyleFor,
  deletingFriendId,
  friendPreviewFor,
  friends,
  getInitial,
  handleDeleteFriend,
  navigate,
}) => (
  <section className="friends-section-card friends-section-card--plain" aria-labelledby="friends-circle-title">
    <div className="friends-section-head">
      <div>
        <p className="friends-section-kicker">CIRCLE</p>
        <h2 id="friends-circle-title" className="friends-title">Your Friends</h2>
        <p className="friends-section-subtitle">Your active network for shared focus and accountability.</p>
      </div>
    </div>
    {friends.length === 0 ? (
      !loading && <p className="message-muted">No friends yet. Add someone from the feed or send a request above.</p>
    ) : (
      <div className="friends-list">
        {friends.map((friend) => {
          const username = friend.friendusername || 'Unknown user';
          const preview = friendPreviewFor(friend.FriendId);
          const canJoinSession = preview.actionLabel === 'Join session';
          const connectedAt = friend.createdAt
            ? `Connected ${formatRelativeFromNow(friend.createdAt)}`
            : 'Connected recently';
          return (
            <article key={`${friend.FriendId}-${friend.createdAt || ''}`} className="friend-row-card">
              <button
                type="button"
                className="friend-row-main friend-row-main-button"
                onClick={() => navigate(`/users/${friend.FriendId}/profile`)}
                aria-label={`Open ${username} profile`}
              >
                <div
                  className="friend-avatar"
                  style={avatarStyleFor(username)}
                  aria-hidden="true"
                >
                  {getInitial(username)}
                </div>
                <div>
                  <p className="friend-name">{username}</p>
                  {preview.status && (
                    <div className="friend-activity">
                      <span
                        className={`friend-activity-dot${preview.isPaused ? ' idle' : ''}`}
                        aria-hidden="true"
                      />
                      <span>{preview.status}</span>
                    </div>
                  )}
                  <p className="friend-meta">{connectedAt}</p>
                </div>
              </button>
              <div className="friend-row-actions">
                <button
                  type="button"
                  className={`compact-button ${canJoinSession ? 'friends-primary-action' : 'friends-secondary-action'}`}
                  onClick={preview.onAction}
                >
                  {preview.actionLabel}
                </button>
                <button
                  type="button"
                  className="compact-button friends-danger-action"
                  disabled={deletingFriendId === friend.FriendId}
                  onClick={() => handleDeleteFriend(friend.FriendId)}
                >
                  {deletingFriendId === friend.FriendId ? 'Deleting...' : 'Remove'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    )}
  </section>
);

CircleSection.propTypes = {
  loading: PropTypes.bool.isRequired,
  avatarStyleFor: PropTypes.func,
  deletingFriendId: PropTypes.any,
  friendPreviewFor: PropTypes.func,
  friends: PropTypes.any,
  getInitial: PropTypes.func,
  handleDeleteFriend: PropTypes.func,
  navigate: PropTypes.any,
};

export default CircleSection;
