import PropTypes from 'prop-types';
import { formatRelativeTime, getReplyFormKey, hasReplyDraftContent } from '../../lib/feedHelpers';
import CommentAvatar from './CommentAvatar';

/** One comment or reply, with the form for answering it. */
const CommentEntry = ({ sessionId, comment, className, comments, now }) => {
  const replyKey = getReplyFormKey(sessionId, comment.id);
  const isReplyFormOpen = Boolean(comments.replyFormOpenByComment[replyKey]);
  const replyDraft = comments.replyDraftByComment[replyKey] || '';
  const isReplySubmitting = Boolean(comments.replySubmittingByComment[replyKey]);
  const replyError = comments.replyErrorByComment[replyKey] || '';
  const hasReplyDraft = hasReplyDraftContent(replyDraft, comment);

  return (
    <>
      <div className={className}>
        <div className="feed-comment-meta">
          <div className="feed-comment-author">
            <CommentAvatar comment={comment} />
            <strong>{comment.authorUsername || 'User'}</strong>
          </div>
          <span>{formatRelativeTime(comment.createdAt, now)}</span>
        </div>
        <p className="feed-comment-content">{comment.content}</p>
        <div className="feed-comment-actions">
          <button
            type="button"
            className="feed-comment-reply-button"
            onClick={() => comments.handleOpenReplyForm(sessionId, comment)}
            disabled={isReplySubmitting}
          >
            <span className="feed-reply-arrow" aria-hidden="true">
              <svg viewBox="0 0 16 16" focusable="false">
                <path d="M5 3v3.4c0 1.7 1.3 3 3 3h4M9.5 7 12 9.4l-2.5 2.4" />
              </svg>
            </span>
            <span>Reply</span>
          </button>
        </div>
      </div>

      {isReplyFormOpen && (
        <form
          className="feed-comment-form feed-comment-reply-form"
          onSubmit={(event) => comments.handlePostReply(sessionId, comment, event)}
        >
          <CommentAvatar comment={comment} className="feed-comment-reply-compose-avatar" />
          <div className="feed-comment-input-shell">
            <input
              type="text"
              className="feed-comment-input"
              value={replyDraft}
              onChange={(event) => comments.setReplyDraftByComment((prev) => ({
                ...prev,
                [replyKey]: event.target.value.slice(0, 1000),
              }))}
              placeholder={`Reply to @${comment.authorUsername || 'user'}…`}
              disabled={isReplySubmitting}
            />
            <button
              type="submit"
              className={`feed-comment-send-button${hasReplyDraft ? ' has-draft' : ''}`}
              disabled={isReplySubmitting || !hasReplyDraft}
              aria-label={isReplySubmitting ? 'Posting reply' : 'Post reply'}
            >
              {isReplySubmitting ? (
                <span className="feed-comment-send-status" aria-hidden="true">...</span>
              ) : (
        <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
          <path d="M4 11.2 20 4l-7.2 16-1.8-6.7L4 11.2Zm7.4 1.4 1 3.7 3.9-8.6-8.6 3.9 3.7 1Zm0 0 4.9-4.9" />
        </svg>
              )}
            </button>
          </div>
          <button
            type="button"
            className="feed-reply-cancel-button"
            onClick={() => comments.handleCancelReply(sessionId, comment.id)}
            disabled={isReplySubmitting}
            aria-label="Cancel reply"
          >
            <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
          {replyError && <p className="message-error feed-reply-error">{replyError}</p>}
        </form>
      )}
    </>
  );
};

CommentEntry.propTypes = {
  sessionId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  comment: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    authorUsername: PropTypes.string,
    content: PropTypes.string,
    createdAt: PropTypes.string,
  }).isRequired,
  className: PropTypes.string.isRequired,
  /** The value returned by `useFeedComments`. */
  comments: PropTypes.shape({
    replyFormOpenByComment: PropTypes.object.isRequired,
    replyDraftByComment: PropTypes.object.isRequired,
    replySubmittingByComment: PropTypes.object.isRequired,
    replyErrorByComment: PropTypes.object.isRequired,
    setReplyDraftByComment: PropTypes.func.isRequired,
    handleOpenReplyForm: PropTypes.func.isRequired,
    handleCancelReply: PropTypes.func.isRequired,
    handlePostReply: PropTypes.func.isRequired,
  }).isRequired,
  now: PropTypes.number.isRequired,
};

export default CommentEntry;
