import PropTypes from 'prop-types';
import { formatDurationCompact } from '../../lib/feedHelpers';
import { getInitial } from '../../lib/text';
import { imageSrc } from '../../lib/imageSrc';

const FeedSidebar = ({ currentUser, identityBio, sidebarStats, onOpenProfile }) => (
    <aside className="feed-sidebar" aria-label="Identity and momentum">
      <article className="feed-side-card">
        <p className="feed-side-kicker">Profile</p>
        <div className="feed-identity-row">
          {currentUser?.profileImage ? (
            <img
              src={imageSrc(currentUser.profileImage)}
              alt=""
              className="feed-identity-avatar-image"
              aria-hidden="true"
            />
          ) : (
            <span className="feed-identity-avatar" aria-hidden="true">
              {getInitial(currentUser?.username)}
            </span>
          )}
          <div className="feed-identity-text">
            <p className="feed-identity-name">{currentUser?.username || 'Guest'}</p>
            <p className="feed-side-muted">Small steps compound.</p>
          </div>
        </div>
        {identityBio && <p className="feed-identity-bio">{identityBio}</p>}
        {currentUser?.id && (
          <button
            type="button"
            className="feed-profile-link"
            onClick={() => onOpenProfile(currentUser.id)}
          >
            View profile →
          </button>
        )}
      </article>

      <article className="feed-side-card">
        <p className="feed-side-kicker">Momentum</p>
        <p className="feed-momentum-main feed-momentum-main--rich">
          <span className="feed-momentum-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" role="img" focusable="false">
              <path d="M7.9 1.2c.3 2-.6 2.8-1.4 3.5-.8.7-1.5 1.3-1.5 2.8 0 1.5 1.2 2.7 2.8 2.7s2.8-1.2 2.8-2.7c0-.9-.4-1.5-.9-2.1-.5-.6-1-1.3-.8-2.2 2.1 1 3.4 3 3.4 5.2 0 3-2.4 5.4-5.3 5.4A5.4 5.4 0 0 1 1.7 8c0-2.9 2.1-5.4 5-6.1.5-.1.9-.4 1.2-.7Zm.2 7.2c.9.6 1.4 1.3 1.4 2.1 0 1-.8 1.8-1.8 1.8a1.8 1.8 0 0 1-1.8-1.8c0-.8.5-1.4 1.2-2 .4-.3.8-.7 1-1.3Z" />
            </svg>
          </span>
          <span className="feed-momentum-count">{sidebarStats.streak}</span>
          <span className="feed-momentum-label">day streak</span>
        </p>
        <p className="feed-side-muted">Active on {sidebarStats.activeDaysLast7} of the last 7 days</p>
        <p className={`feed-momentum-trend ${sidebarStats.trendTone}`}>{sidebarStats.trendText}</p>
      </article>

      <article className="feed-side-card">
        <p className="feed-side-kicker">This Week</p>
        <div className="feed-quick-grid">
          <div>
            <span>Sessions</span>
            <strong>{sidebarStats.sessionsLast7}</strong>
          </div>
          <div>
            <span>Focus time</span>
            <strong>{formatDurationCompact(sidebarStats.visibleDurationLast7)}</strong>
          </div>
          <div>
            <span>Current status</span>
            <strong>{sidebarStats.liveStatus}</strong>
          </div>
          <div>
            <span>Total sessions</span>
            <strong>{sidebarStats.totalSessions}</strong>
          </div>
        </div>
      </article>
    </aside>
);

FeedSidebar.propTypes = {
  currentUser: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    username: PropTypes.string,
    profileImage: PropTypes.string,
  }),
  identityBio: PropTypes.string,
  sidebarStats: PropTypes.shape({
    streak: PropTypes.number,
    activeDaysLast7: PropTypes.number,
    trendTone: PropTypes.string,
    trendText: PropTypes.string,
    sessionsLast7: PropTypes.number,
    visibleDurationLast7: PropTypes.number,
    liveStatus: PropTypes.string,
    totalSessions: PropTypes.number,
  }).isRequired,
  onOpenProfile: PropTypes.func.isRequired,
};

FeedSidebar.defaultProps = {
  currentUser: null,
  identityBio: '',
};

export default FeedSidebar;
