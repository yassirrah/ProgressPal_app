import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { formatDurationCompact, formatMetric, formatMetricPill, formatRelativeTime, getCommentsViewState, isPrivateVisibility, isSessionOngoing, isSessionPaused } from '../../lib/feedHelpers';
import { getElapsedSeconds } from '../../lib/sessionTime';
import { imageSrc } from '../../lib/imageSrc';
import { getInitial } from '../../lib/text';
import ActivityIcon from './ActivityIcon';
import CommentsPanel from './CommentsPanel';
import FeedReactions from './FeedReactions';

const FeedCard = ({
  item,
  currentUser,
  now,
  likeState,
  likePending,
  onToggleLike,
  joinStatus,
  joinSubmitting,
  onRequestJoin,
  cheerPending,
  onCheer,
  comments,
  onOpenProfile,
  onError,
}) => {
  const navigate = useNavigate();
  const isLiveCard = isSessionOngoing(item) || isSessionPaused(item);
  const isPrivateSession = isPrivateVisibility(item);
  const participantCount = item.participantCount ?? 1;
  const roomParticipantLabel = participantCount === 1 ? '1 participant' : `${participantCount} participants`;
  const visibilityLabel = item.visibility
    ? `${item.visibility.charAt(0)}${item.visibility.slice(1).toLowerCase()}`
    : 'Private';
  const footerScopeLabel = isPrivateSession
    ? 'Private session'
    : isLiveCard
    ? `${visibilityLabel} room`
    : `${visibilityLabel} session recap`;
  const commentsView = getCommentsViewState(item, comments);
  const showComments = !isPrivateSession && commentsView.hasContent;

  return (
    <article
      className={`feed-card ${isLiveCard ? 'feed-card--live' : 'feed-card--ended'}${showComments ? ' feed-card--comments-open' : ''}`}
    >
      <div className="feed-card-head">
        <div className="feed-author">
          <button
            type="button"
            className="feed-avatar-button"
            onClick={() => onOpenProfile(item.userId)}
            aria-label={`View ${item.username}'s profile`}
          >
            {item.profileImage ? (
              <img
                src={imageSrc(item.profileImage)}
                alt=""
                className="feed-avatar-image"
                aria-hidden="true"
              />
            ) : (
              <span className="feed-avatar" aria-hidden="true">
                {getInitial(item.username)}
              </span>
            )}
          </button>
          <div className="feed-user-row">
            <p className="feed-user-line">
              <button
                type="button"
                className="feed-user-link"
                onClick={() => onOpenProfile(item.userId)}
              >
                {item.username}
              </button>
              <span className="feed-ago-inline">{formatRelativeTime(item.startedAt, now)}</span>
            </p>
          </div>
        </div>
        {isLiveCard && (
          <div className="feed-head-right">
            <span className={`feed-status-badge ${isSessionPaused(item) ? 'paused' : 'live'}`}>
              {isSessionPaused(item) ? 'Paused' : 'Live'}
            </span>
          </div>
        )}
      </div>

      <div className="feed-activity-hero">
        <div className="feed-activity-icon" aria-hidden="true">
          <ActivityIcon activityName={item.activityTypeName} />
        </div>
        <div>
          <p className="feed-title-large">{item.activityTypeName}</p>
          {item.title && <p className="feed-title">{item.title}</p>}
        </div>
      </div>

      <div className="feed-hero-row">
        <div className="feed-hero-stat">
          <span className="feed-hero-label">Total Time</span>
          <strong className="feed-hero-value">
            {formatDurationCompact(getElapsedSeconds(item, now))}
          </strong>
        </div>
        {isLiveCard && (
          <div className="feed-hero-stat feed-hero-stat--room">
            <span className="feed-hero-label">Room</span>
            <strong className="feed-hero-value">
              {roomParticipantLabel}
            </strong>
          </div>
        )}
        {formatMetricPill(item) && (
          <div className="feed-metric-pill" title={formatMetric(item)}>
            {formatMetricPill(item)}
          </div>
        )}
      </div>

      {isLiveCard && currentUser && currentUser.id !== item.userId && (
        <div className="feed-join-request-row">
          {joinStatus === 'ACCEPTED' ? (
            <button
              type="button"
              className="compact-button feed-room-cta-button feed-room-cta-button--enter"
              onClick={() => navigate(`/sessions/${item.id}/room`, {
                state: {
                  sessionContext: {
                    hostName: item.username,
                    activityName: item.activityTypeName,
                    startedAt: item.startedAt,
                    visibility: item.visibility,
                  },
                },
              })}
            >
              Enter Room
            </button>
          ) : (
            <button
              type="button"
              className={`compact-button feed-room-cta-button feed-room-cta-button--request${joinStatus === 'PENDING' ? ' is-pending' : ''}${joinStatus === 'REJECTED' ? ' is-rejected' : ''}`}
              onClick={() => onRequestJoin(item)}
              disabled={
                joinSubmitting
                || joinStatus === 'PENDING'
                || joinStatus === 'REJECTED'
              }
            >
              {joinSubmitting
                ? 'Requesting...'
                : (joinStatus === 'PENDING'
                  ? 'Pending'
                  : (joinStatus === 'REJECTED'
                    ? 'Rejected'
                    : 'Request to Join'))}
            </button>
          )}
          <button
            type="button"
            className="compact-button feed-cheer-button"
            onClick={() => onCheer(item)}
            disabled={cheerPending}
            data-testid="feed-cheer"
            title="Send a cheer to their room"
          >
            {'\u{1F4E3}'} Cheer
          </button>
        </div>
      )}

      <div className="feed-card-footer">
        {isPrivateSession ? (
          <div className="feed-private-session-label" aria-label="Private session">
            <span className="feed-private-session-icon" aria-hidden="true">
              <svg viewBox="0 0 16 16" focusable="false">
                <path d="M8 1.8a3 3 0 0 0-3 3V6H4a1 1 0 0 0-1 1v6.2a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-1V4.8a3 3 0 0 0-3-3Zm1.8 4.2H6.2V4.8a1.8 1.8 0 0 1 3.6 0V6Z" />
              </svg>
            </span>
            <span>{footerScopeLabel}</span>
          </div>
        ) : (
          <>
            <div className="feed-engagement-summary">
              {item.profileImage ? (
                <img
                  src={imageSrc(item.profileImage)}
                  alt=""
                  className="feed-engagement-avatar-image"
                  aria-hidden="true"
                />
              ) : (
                <span className="feed-engagement-avatar" aria-hidden="true">
                  {getInitial(item.username)}
                </span>
              )}
              <span className="feed-engagement-text">
                {footerScopeLabel}
              </span>
            </div>

            <div className="feed-engagement-actions">
              <button
                type="button"
                className={`feed-action-icon-button kudos-button ${likeState.likedByMe ? 'active' : ''}`}
                onClick={() => onToggleLike(item)}
                disabled={likePending}
                aria-label={likeState.likedByMe ? 'Unlike session' : 'Like session'}
                title={likeState.likedByMe ? 'Unlike' : 'Like'}
              >
                <span className="feed-action-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    <path
                      d="M12.001 20.727l-.886-.808C6.12 15.36 3 12.527 3 9.045 3 6.207 5.239 4 8.032 4c1.579 0 3.094.734 3.969 1.904C12.874 4.734 14.389 4 15.968 4 18.761 4 21 6.207 21 9.045c0 3.482-3.12 6.315-8.115 10.874z"
                      fill={likeState.likedByMe ? 'currentColor' : 'none'}
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span className="feed-action-count">{likeState.likesCount || 0}</span>
              </button>
              <FeedReactions item={item} userId={currentUser?.id} onError={onError} />
              <button
                type="button"
                className={`feed-action-icon-button feed-comment-button ${showComments && !commentsView.isCollapsed ? 'active' : ''}`}
                onClick={() => comments.handleToggleCommentComposer(item.id)}
                aria-label={commentsView.buttonLabel}
                title={commentsView.buttonLabel}
              >
                <span className="feed-action-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    <path
                      d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 17.5H9l-4.5 3v-3H4A1.5 1.5 0 0 1 2.5 16V7A1.5 1.5 0 0 1 4 5.5z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span className="feed-action-count">{commentsView.count}</span>
              </button>
            </div>
          </>
        )}
      </div>

      {showComments && (
        <CommentsPanel sessionId={item.id} view={commentsView} comments={comments} now={now} />
      )}
    </article>
  );
};

FeedCard.propTypes = {
  item: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    username: PropTypes.string,
    profileImage: PropTypes.string,
    activityTypeName: PropTypes.string,
    title: PropTypes.string,
    visibility: PropTypes.string,
    startedAt: PropTypes.string,
    participantCount: PropTypes.number,
  }).isRequired,
  currentUser: PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]) }),
  now: PropTypes.number.isRequired,
  likeState: PropTypes.shape({ likedByMe: PropTypes.bool, likesCount: PropTypes.number }).isRequired,
  likePending: PropTypes.bool,
  onToggleLike: PropTypes.func.isRequired,
  joinStatus: PropTypes.string.isRequired,
  joinSubmitting: PropTypes.bool,
  onRequestJoin: PropTypes.func.isRequired,
  cheerPending: PropTypes.bool.isRequired,
  onCheer: PropTypes.func.isRequired,
  comments: PropTypes.shape({ handleToggleCommentComposer: PropTypes.func.isRequired }).isRequired,
  onOpenProfile: PropTypes.func.isRequired,
  onError: PropTypes.func.isRequired,
};

export default FeedCard;
