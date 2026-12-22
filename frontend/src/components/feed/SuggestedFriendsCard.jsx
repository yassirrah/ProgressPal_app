import PropTypes from 'prop-types';
import { getSuggestedFriendSignal, getSuggestionAvatarTone } from '../../lib/feedHelpers';
import { getInitial } from '../../lib/text';
import { imageSrc } from '../../lib/imageSrc';

const SuggestedFriendsCard = ({ suggestedFriends, loading, sendingSuggestionId, onSendRequest, onOpenProfile }) => (
    <aside className="feed-rightbar" aria-label="Suggested friends">
      <article className="feed-side-card">
        <p className="feed-side-kicker">Suggested Friends</p>
        {suggestedFriends.length === 0 ? (
          <p className="feed-side-muted">{loading ? 'Loading...' : 'No suggestions right now.'}</p>
        ) : (
          <div className="feed-suggest-list">
            {suggestedFriends.map((candidate) => {
              const candidateSignal = getSuggestedFriendSignal(candidate);
              const avatarTone = getSuggestionAvatarTone(candidate);
              return (
                <article key={candidate.userId} className="feed-suggest-item">
                  <button
                    type="button"
                    className="feed-suggest-main feed-suggest-main-button"
                    onClick={() => onOpenProfile(candidate.userId)}
                    aria-label={`Open ${candidate.username || 'user'} profile`}
                  >
                    {candidate.profileImage ? (
                      <img
                        src={imageSrc(candidate.profileImage)}
                        alt=""
                        className="feed-suggest-avatar-image"
                        aria-hidden="true"
                      />
                    ) : (
                      <span className={`feed-suggest-avatar feed-suggest-avatar--${avatarTone}`} aria-hidden="true">
                        {getInitial(candidate.username)}
                      </span>
                    )}
                    <div className="feed-suggest-text">
                      <p className="feed-suggest-name">{candidate.username || 'Unknown user'}</p>
                      {candidateSignal && (
                        <p className="feed-suggest-signal">{candidateSignal}</p>
                      )}
                      {candidate.bio && candidate.bio.trim() && (
                        <p className="feed-suggest-bio">{candidate.bio.trim()}</p>
                      )}
                    </div>
                  </button>
                  <button
                    type="button"
                    className="compact-button secondary-button feed-suggest-add-button"
                    onClick={() => onSendRequest(candidate)}
                    disabled={sendingSuggestionId === candidate.userId}
                  >
                    {sendingSuggestionId === candidate.userId ? 'Adding...' : 'Add'}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </article>
    </aside>
);

SuggestedFriendsCard.propTypes = {
  loading: PropTypes.bool.isRequired,
  suggestedFriends: PropTypes.arrayOf(PropTypes.shape({
    userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    username: PropTypes.string,
    profileImage: PropTypes.string,
    bio: PropTypes.string,
  })).isRequired,
  sendingSuggestionId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onSendRequest: PropTypes.func.isRequired,
  onOpenProfile: PropTypes.func.isRequired,
};

SuggestedFriendsCard.defaultProps = {
  sendingSuggestionId: null,
};

export default SuggestedFriendsCard;
