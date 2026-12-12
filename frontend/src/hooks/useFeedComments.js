import { useCallback, useEffect, useRef, useState } from 'react';
import { createSessionComment, getSessionComments } from '../lib/api';
import {
  ensureLeadingMention,
  getReplyFormKey,
  getReplySubmitContent,
  getReplyThreadKey,
  hasReplyDraftContent,
  isReplyComment,
} from '../lib/feedHelpers';

/**
 * Comment and reply state for the feed cards: per-session comment lists,
 * composer and reply forms, and the handlers that load and post comments.
 */
const useFeedComments = ({ currentUser, feedItems }) => {
  const [commentsBySession, setCommentsBySession] = useState({});
  const [commentComposerOpenBySession, setCommentComposerOpenBySession] = useState({});
  const [commentDraftBySession, setCommentDraftBySession] = useState({});
  const [commentLoadingBySession, setCommentLoadingBySession] = useState({});
  const [commentSubmittingBySession, setCommentSubmittingBySession] = useState({});
  const [commentErrorBySession, setCommentErrorBySession] = useState({});
  const [commentCollapsedBySession, setCommentCollapsedBySession] = useState({});
  const [replyFormOpenByComment, setReplyFormOpenByComment] = useState({});
  const [replyDraftByComment, setReplyDraftByComment] = useState({});
  const [replySubmittingByComment, setReplySubmittingByComment] = useState({});
  const [replyErrorByComment, setReplyErrorByComment] = useState({});
  const [expandedReplyThreads, setExpandedReplyThreads] = useState({});

  const loadCommentsForSession = useCallback(async (sessionId) => {
    if (!currentUser?.id || !sessionId) return;
    if (commentLoadingBySession[sessionId]) return;

    setCommentLoadingBySession((prev) => ({ ...prev, [sessionId]: true }));
    setCommentErrorBySession((prev) => ({ ...prev, [sessionId]: '' }));
    try {
      const comments = await getSessionComments(currentUser.id, sessionId, { initiator: 'Feed:commentsPanel' });
      setCommentsBySession((prev) => ({
        ...prev,
        [sessionId]: Array.isArray(comments) ? comments : [],
      }));
    } catch (err) {
      setCommentErrorBySession((prev) => ({
        ...prev,
        [sessionId]: err.message || 'Failed to load comments',
      }));
    } finally {
      setCommentLoadingBySession((prev) => ({ ...prev, [sessionId]: false }));
    }
  }, [commentLoadingBySession, currentUser]);

  // Keep loaded comment lists in step with the server. Once a session's comments are loaded the
  // card shows the loaded list, so comments added or deleted by other people would never appear
  // (or change the count) while the feed keeps polling. When a refresh reports a comment count that
  // no longer matches the loaded list, reload that session's comments once for that count.
  const syncedServerCountRef = useRef({});
  useEffect(() => {
    feedItems.forEach((item) => {
      const loaded = commentsBySession[item.id];
      const serverCount = item.commentCount;
      if (!Array.isArray(loaded) || typeof serverCount !== 'number') return;
      if (loaded.length === serverCount) {
        delete syncedServerCountRef.current[item.id];
        return;
      }
      if (syncedServerCountRef.current[item.id] === serverCount) return;
      syncedServerCountRef.current[item.id] = serverCount;
      void loadCommentsForSession(item.id);
    });
  }, [feedItems, commentsBySession, loadCommentsForSession]);

  const handleToggleCommentComposer = (sessionId) => {
    const loadedComments = commentsBySession[sessionId];
    if (Array.isArray(loadedComments) && loadedComments.length > 0) {
      const shouldExpand = Boolean(commentCollapsedBySession[sessionId]);
      setCommentCollapsedBySession((prev) => ({
        ...prev,
        [sessionId]: !prev[sessionId],
      }));
      if (shouldExpand) {
        setCommentComposerOpenBySession((prev) => ({
          ...prev,
          [sessionId]: true,
        }));
      }
      return;
    }

    setCommentCollapsedBySession((prev) => ({
      ...prev,
      [sessionId]: false,
    }));
    const commentsNotLoaded = commentsBySession[sessionId] === undefined;
    setCommentComposerOpenBySession((prev) => ({
      ...prev,
      // First open (comments not fetched yet) must always open, never toggle closed mid-load.
      [sessionId]: commentsNotLoaded ? true : !prev[sessionId],
    }));
    if (!commentsNotLoaded) return;
    void loadCommentsForSession(sessionId);
  };

  const handlePostComment = async (sessionId, event) => {
    event.preventDefault();
    if (!currentUser?.id || !sessionId) return;
    if (commentSubmittingBySession[sessionId]) return;

    const draft = commentDraftBySession[sessionId] || '';
    const content = draft.trim();
    if (!content) return;

    setCommentSubmittingBySession((prev) => ({ ...prev, [sessionId]: true }));
    setCommentErrorBySession((prev) => ({ ...prev, [sessionId]: '' }));
    try {
      const created = await createSessionComment(currentUser.id, sessionId, { content });
      setCommentsBySession((prev) => ({
        ...prev,
        [sessionId]: [...(prev[sessionId] || []), created],
      }));
      setCommentDraftBySession((prev) => ({ ...prev, [sessionId]: '' }));
    } catch (err) {
      setCommentErrorBySession((prev) => ({
        ...prev,
        [sessionId]: err.message || 'Failed to post comment',
      }));
    } finally {
      setCommentSubmittingBySession((prev) => ({ ...prev, [sessionId]: false }));
    }
  };

  const handleToggleCommentsCollapsed = (sessionId) => {
    setCommentCollapsedBySession((prev) => ({
      ...prev,
      [sessionId]: !prev[sessionId],
    }));
  };

  const handleOpenReplyForm = (sessionId, targetComment) => {
    if (!targetComment?.id) return;
    const replyKey = getReplyFormKey(sessionId, targetComment.id);
    setReplyFormOpenByComment((prev) => ({ ...prev, [replyKey]: true }));
    if (isReplyComment(targetComment)) {
      setReplyDraftByComment((prev) => ({
        ...prev,
        [replyKey]: ensureLeadingMention(prev[replyKey], targetComment.authorUsername, { keepTrailingSpace: true }),
      }));
    }
    setReplyErrorByComment((prev) => ({ ...prev, [replyKey]: '' }));
  };

  const handleCancelReply = (sessionId, commentId) => {
    const replyKey = getReplyFormKey(sessionId, commentId);
    if (replySubmittingByComment[replyKey]) return;

    setReplyFormOpenByComment((prev) => ({ ...prev, [replyKey]: false }));
    setReplyDraftByComment((prev) => ({ ...prev, [replyKey]: '' }));
    setReplyErrorByComment((prev) => ({ ...prev, [replyKey]: '' }));
  };

  const handlePostReply = async (sessionId, targetComment, event) => {
    event.preventDefault();
    if (!currentUser?.id || !sessionId || !targetComment?.id) return;

    const replyKey = getReplyFormKey(sessionId, targetComment.id);
    if (replySubmittingByComment[replyKey]) return;

    const parentCommentId = targetComment.parentCommentId ?? targetComment.id;
    const replyToCommentId = targetComment.id;
    const draft = replyDraftByComment[replyKey] || '';
    const content = getReplySubmitContent(draft, targetComment);
    if (!content || !hasReplyDraftContent(draft, targetComment) || parentCommentId == null) return;

    setReplySubmittingByComment((prev) => ({ ...prev, [replyKey]: true }));
    setReplyErrorByComment((prev) => ({ ...prev, [replyKey]: '' }));
    try {
      const created = await createSessionComment(currentUser.id, sessionId, {
        content,
        parentCommentId,
        replyToCommentId,
      });
      setCommentsBySession((prev) => ({
        ...prev,
        [sessionId]: [...(prev[sessionId] || []), created],
      }));
      setReplyDraftByComment((prev) => ({ ...prev, [replyKey]: '' }));
      setReplyFormOpenByComment((prev) => ({ ...prev, [replyKey]: false }));
      setExpandedReplyThreads((prev) => ({
        ...prev,
        [getReplyThreadKey(sessionId, parentCommentId)]: true,
      }));
    } catch (err) {
      setReplyErrorByComment((prev) => ({
        ...prev,
        [replyKey]: err.message || 'Failed to post reply',
      }));
    } finally {
      setReplySubmittingByComment((prev) => ({ ...prev, [replyKey]: false }));
    }
  };

  const handleToggleReplyThread = (sessionId, commentId, expanded) => {
    setExpandedReplyThreads((prev) => ({
      ...prev,
      [getReplyThreadKey(sessionId, commentId)]: expanded,
    }));
  };

  return {
    commentsBySession,
    commentComposerOpenBySession,
    commentDraftBySession,
    setCommentDraftBySession,
    commentLoadingBySession,
    commentSubmittingBySession,
    commentErrorBySession,
    commentCollapsedBySession,
    replyFormOpenByComment,
    replyDraftByComment,
    setReplyDraftByComment,
    replySubmittingByComment,
    replyErrorByComment,
    expandedReplyThreads,
    handleToggleCommentComposer,
    handlePostComment,
    handleToggleCommentsCollapsed,
    handleOpenReplyForm,
    handleCancelReply,
    handlePostReply,
    handleToggleReplyThread,
  };
};

export default useFeedComments;
