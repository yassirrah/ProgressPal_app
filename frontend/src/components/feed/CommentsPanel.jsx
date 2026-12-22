import PropTypes from 'prop-types';
import { DEFAULT_EXPANDED_REPLY_LIMIT, getReplyThreadKey, groupCommentsWithReplies } from '../../lib/feedHelpers';
import CommentEntry from './CommentEntry';

const CommentsPanel = ({ sessionId, view, comments, now }) => {
  const {
    list, count, isComposerOpen, canToggle, isCollapsed,
  } = view;
  const threads = groupCommentsWithReplies(list);
  const countLabel = `${count} comment${count === 1 ? '' : 's'}`;
  const draft = comments.commentDraftBySession[sessionId] || '';
  const isSubmitting = Boolean(comments.commentSubmittingBySession[sessionId]);
  const hasDraft = draft.trim().length > 0;
  const isLoading = comments.commentLoadingBySession[sessionId];
  const error = comments.commentErrorBySession[sessionId];

  return (
    <section className="feed-comments-panel" aria-label="Comments">
      {canToggle ? (
        <button
          type="button"
          className={`feed-comments-header feed-comments-header-button${isCollapsed ? ' is-collapsed' : ''}`}
          onClick={() => comments.handleToggleCommentsCollapsed(sessionId)}
          aria-expanded={!isCollapsed}
        >
          <span className="feed-comments-header-label">
            <span>{countLabel}</span>
            <span className="feed-comments-chevron" aria-hidden="true">▾</span>
          </span>
          <span aria-hidden="true" />
        </button>
      ) : (
        <div className="feed-comments-header">
          <span>{countLabel}</span>
          <span aria-hidden="true" />
        </div>
      )}

      <div className={`feed-comments-collapsible${isCollapsed ? ' is-collapsed' : ''}`}>
        <div className="feed-comments-collapsible-inner">
          {isComposerOpen && (
            <form className="feed-comment-form" onSubmit={(event) => comments.handlePostComment(sessionId, event)}>
              <div className="feed-comment-input-shell">
                <input
                  type="text"
                  className="feed-comment-input"
                  value={draft}
                  onChange={(event) => comments.setCommentDraftBySession((prev) => ({
                    ...prev,
                    [sessionId]: event.target.value.slice(0, 1000),
                  }))}
                  placeholder="Add a comment..."
                  disabled={isSubmitting}
                />
                <button
                  type="submit"
                  className={`feed-comment-send-button${hasDraft ? ' has-draft' : ''}`}
                  disabled={isSubmitting || !hasDraft}
                  aria-label={isSubmitting ? 'Posting comment' : 'Post comment'}
                >
                  {isSubmitting ? (
                    <span className="feed-comment-send-status" aria-hidden="true">...</span>
                  ) : (
                    <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
                      <path d="M4 11.2 20 4l-7.2 16-1.8-6.7L4 11.2Zm7.4 1.4 1 3.7 3.9-8.6-8.6 3.9 3.7 1Zm0 0 4.9-4.9" />
                    </svg>
                  )}
                </button>
              </div>
            </form>
          )}

          {error && <p className="message-error">{error}</p>}

          {isLoading && <p className="message-muted">Loading comments...</p>}

          {!isLoading && count > 0 && (
            <div className="feed-comments-list">
              {threads.map((comment) => {
                const repliesCount = comment.replies.length;
                const expansion = comments.expandedReplyThreads[getReplyThreadKey(sessionId, comment.id)];
                const areRepliesExpanded = repliesCount > 0
                  && (expansion ?? repliesCount <= DEFAULT_EXPANDED_REPLY_LIMIT);
                return (
                  <article key={comment.id} className="feed-comment-thread">
                    <CommentEntry
                      sessionId={sessionId}
                      comment={comment}
                      className={`feed-comment-item feed-comment-item--parent${areRepliesExpanded ? ' has-replies' : ''}`}
                      comments={comments}
                      now={now}
                    />

                    {repliesCount > 0 && (
                      <button
                        type="button"
                        className={`feed-view-replies-button${areRepliesExpanded ? ' is-expanded' : ''}`}
                        onClick={() => comments.handleToggleReplyThread(sessionId, comment.id, !areRepliesExpanded)}
                        aria-expanded={areRepliesExpanded}
                      >
                        {`${areRepliesExpanded ? 'Hide' : 'View'} ${repliesCount} ${repliesCount === 1 ? 'reply' : 'replies'}`}
                      </button>
                    )}

                    {areRepliesExpanded && (
                      <div className="feed-comment-replies">
                        {comment.replies.map((reply) => (
                          <article key={reply.id} className="feed-comment-reply-thread">
                            <CommentEntry
                              sessionId={sessionId}
                              comment={reply}
                              className="feed-comment-item feed-comment-item--reply"
                              comments={comments}
                              now={now}
                            />
                          </article>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {!isLoading && isComposerOpen && count === 0 && (
            <p className="message-muted" style={{ margin: 0 }}>No comments yet.</p>
          )}
        </div>
      </div>
    </section>
  );
};

CommentsPanel.propTypes = {
  sessionId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  /** From `getCommentsViewState`. */
  view: PropTypes.shape({
    list: PropTypes.array.isRequired,
    count: PropTypes.number.isRequired,
    isComposerOpen: PropTypes.bool.isRequired,
    canToggle: PropTypes.bool.isRequired,
    isCollapsed: PropTypes.bool.isRequired,
  }).isRequired,
  /** The value returned by `useFeedComments`. */
  comments: PropTypes.shape({
    commentDraftBySession: PropTypes.object.isRequired,
    commentSubmittingBySession: PropTypes.object.isRequired,
    commentLoadingBySession: PropTypes.object.isRequired,
    commentErrorBySession: PropTypes.object.isRequired,
    expandedReplyThreads: PropTypes.object.isRequired,
    setCommentDraftBySession: PropTypes.func.isRequired,
    handlePostComment: PropTypes.func.isRequired,
    handleToggleCommentsCollapsed: PropTypes.func.isRequired,
    handleToggleReplyThread: PropTypes.func.isRequired,
  }).isRequired,
  now: PropTypes.number.isRequired,
};

export default CommentsPanel;
