import PropTypes from 'prop-types';

const FriendsHeader = ({
  friends,
  incomingRequests,
  setShowAddPanel,
  setShowRequestsPanel,
  showAddPanel,
  showRequestsPanel,
  visibleFriendSuggestions,
}) => (
  <header className="friends-page-header">
    <div className="friends-header-top">
      <div>
        <h1 className="friends-title-main">Friends</h1>
        <p className="friends-subtitle">Build a focused circle, discover people, and keep momentum together.</p>
      </div>
      <div className="friends-toolbar">
        <button
          type="button"
          className={`compact-button friends-toolbar-button friends-outline-action${showAddPanel ? ' active' : ''}`}
          onClick={() => setShowAddPanel((prev) => !prev)}
        >
          Add friend
        </button>
        <button
          type="button"
          className={`compact-button friends-toolbar-button friends-outline-action${showRequestsPanel ? ' active' : ''}`}
          onClick={() => setShowRequestsPanel((prev) => !prev)}
        >
          Requests
          {incomingRequests.length > 0 && (
            <span className="friends-toolbar-count-pill" aria-label={`${incomingRequests.length} pending requests`}>
              {incomingRequests.length}
            </span>
          )}
        </button>
      </div>
    </div>
    <div className="friends-stat-row" role="list" aria-label="Friendship overview">
      <span className="friends-stat-pill friends-stat-pill--active" role="listitem">
        <strong>{friends.length}</strong>
        friend{friends.length === 1 ? '' : 's'}
      </span>
      <span className="friends-stat-separator" aria-hidden="true" />
      <span className="friends-stat-pill" role="listitem">
        <strong>{incomingRequests.length}</strong>
        request{incomingRequests.length === 1 ? '' : 's'}
      </span>
      <span className="friends-stat-separator" aria-hidden="true" />
      <span className="friends-stat-pill" role="listitem">
        <strong>{visibleFriendSuggestions.length}</strong>
        suggestion{visibleFriendSuggestions.length === 1 ? '' : 's'}
      </span>
    </div>
  </header>
);

FriendsHeader.propTypes = {
  friends: PropTypes.any,
  incomingRequests: PropTypes.any,
  setShowAddPanel: PropTypes.func,
  setShowRequestsPanel: PropTypes.func,
  showAddPanel: PropTypes.any,
  showRequestsPanel: PropTypes.any,
  visibleFriendSuggestions: PropTypes.any,
};

export default FriendsHeader;
