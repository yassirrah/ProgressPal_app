import PropTypes from 'prop-types';

const AddFriendPanel = ({
  avatarStyleFor,
  friendLookup,
  getInitial,
  handleLookupChange,
  handleOpenCandidateProfile,
  handleSendRequest,
  lookupFocused,
  searchingUsers,
  sendSuccessPulse,
  sending,
  setLookupFocused,
  visibleSuggestions,
}) => (
  <section className="friends-section-card friends-section-card--accent">
    <div className="friends-section-head">
      <div>
        <p className="friends-section-kicker">ADD</p>
        <h2>Find by Username</h2>
      </div>
    </div>
    <form onSubmit={handleSendRequest} className="friends-form">
      <div>
        <label>Search by Username or User ID</label>
        <div className="friends-lookup">
          <input
            type="text"
            value={friendLookup}
            onChange={(e) => handleLookupChange(e.target.value)}
            onFocus={() => setLookupFocused(true)}
            onBlur={() => window.setTimeout(() => setLookupFocused(false), 100)}
            placeholder="Type a username or paste a UUID"
            required
            autoComplete="off"
          />
          {lookupFocused && (visibleSuggestions.length > 0 || searchingUsers) && (
            <div className="friends-typeahead-list" role="listbox" aria-label="User suggestions">
              {searchingUsers && (
                <div className="friends-typeahead-status">Searching usernames...</div>
              )}
              {!searchingUsers && visibleSuggestions.map((candidate) => (
                <div key={candidate.id} className="friends-typeahead-item">
                  <button
                    type="button"
                    className="friends-typeahead-profile"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleOpenCandidateProfile(candidate.id);
                    }}
                  >
                    <span
                      className="friend-avatar friend-avatar--mini"
                      style={avatarStyleFor(candidate.username)}
                      aria-hidden="true"
                    >
                      {getInitial(candidate.username)}
                    </span>
                    <span className="friends-typeahead-text">
                      <span className="friends-typeahead-name">{candidate.username}</span>
                      <span className="friends-typeahead-meta">Open profile</span>
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="friends-form-actions">
        <button
          type="submit"
          disabled={sending || !friendLookup.trim()}
          className={`friends-primary-action${sendSuccessPulse ? ' button-success-pulse' : ''}`}
        >
          {sending ? 'Sending...' : sendSuccessPulse ? 'Request sent' : 'Send request'}
        </button>
      </div>
    </form>
  </section>
);

AddFriendPanel.propTypes = {
  avatarStyleFor: PropTypes.func,
  friendLookup: PropTypes.any,
  getInitial: PropTypes.func,
  handleLookupChange: PropTypes.func,
  handleOpenCandidateProfile: PropTypes.func,
  handleSendRequest: PropTypes.func,
  lookupFocused: PropTypes.any,
  searchingUsers: PropTypes.any,
  sendSuccessPulse: PropTypes.any,
  sending: PropTypes.any,
  setLookupFocused: PropTypes.func,
  visibleSuggestions: PropTypes.any,
};

export default AddFriendPanel;
