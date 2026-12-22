import PropTypes from 'prop-types';

const DiscoverSection = ({
  loading,
  avatarStyleFor,
  displayedSuggestions,
  getInitial,
  handleSendSuggestionRequest,
  hiddenSuggestionsCount,
  navigate,
  sendingSuggestionId,
  setShowAllSuggestions,
  showAllSuggestions,
  suggestionContextFor,
  visibleFriendSuggestions,
}) => (
  <section className="friends-section-card friends-section-card--plain" aria-labelledby="friends-discover-title">
    <div className="friends-section-head">
      <div>
        <p className="friends-section-kicker">DISCOVER</p>
        <h2 id="friends-discover-title" className="friends-title">Suggested for You</h2>
        <p className="friends-section-subtitle">People likely to fit your productivity and focus network.</p>
      </div>
    </div>
    {visibleFriendSuggestions.length === 0 ? (
      !loading && <p className="message-muted">No suggestions right now. Check back soon.</p>
    ) : (
      <>
        <div className="friends-list">
          {displayedSuggestions.map((candidate) => {
            const username = candidate.username || 'Unknown user';
            const context = suggestionContextFor(candidate);
            return (
              <article key={candidate.userId} className="friend-row-card friend-row-card--suggested">
                <button
                  type="button"
                  className="friend-row-main friend-row-main-button"
                  onClick={() => navigate(`/users/${candidate.userId}/profile`)}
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
                    <p className="friend-meta friend-meta--single-line">{context.reasonLine}</p>
                    <div className="friend-context-row friend-context-row--suggested" aria-hidden="true">
                      {context.tags.map((tag) => (
                        <span
                          key={`${candidate.userId}-${tag.label}-${tag.type}`}
                          className={`friend-context-chip friend-context-chip--${tag.type}`}
                        >
                          {tag.label}
                        </span>
                      ))}
                    </div>
                  </div>
                </button>
                <div className="friend-row-actions friend-row-actions--suggested">
                  <button
                    type="button"
                    className="compact-button friends-primary-action"
                    disabled={sendingSuggestionId === candidate.userId}
                    onClick={() => handleSendSuggestionRequest(candidate)}
                  >
                    {sendingSuggestionId === candidate.userId ? 'Sending...' : 'Add'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
        {!showAllSuggestions && hiddenSuggestionsCount > 0 && (
          <button
            type="button"
            className="friends-more-suggestions-link"
            onClick={() => setShowAllSuggestions(true)}
          >
            + {hiddenSuggestionsCount} more suggestions
          </button>
        )}
      </>
    )}
  </section>
);

DiscoverSection.propTypes = {
  loading: PropTypes.bool.isRequired,
  avatarStyleFor: PropTypes.func,
  displayedSuggestions: PropTypes.any,
  getInitial: PropTypes.func,
  handleSendSuggestionRequest: PropTypes.func,
  hiddenSuggestionsCount: PropTypes.any,
  navigate: PropTypes.any,
  sendingSuggestionId: PropTypes.any,
  setShowAllSuggestions: PropTypes.func,
  showAllSuggestions: PropTypes.any,
  suggestionContextFor: PropTypes.func,
  visibleFriendSuggestions: PropTypes.any,
};

export default DiscoverSection;
