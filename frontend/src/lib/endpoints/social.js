import { authHeaders } from '../authStorage';
import { client, toErrorMessage, withAuditConfig } from '../apiClient';

export async function getSessionLikes(userId, sessionId, options = {}) {
  try {
    const { data } = await client.get(`/sessions/${sessionId}/likes`, withAuditConfig({
      headers: authHeaders(userId),
    }, options));
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load likes'));
  }
}

export async function likeSession(userId, sessionId) {
  try {
    const { data } = await client.put(`/sessions/${sessionId}/likes`, null, {
      headers: authHeaders(userId),
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to like session'));
  }
}

export async function unlikeSession(userId, sessionId) {
  try {
    const { data } = await client.delete(`/sessions/${sessionId}/likes`, {
      headers: authHeaders(userId),
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to unlike session'));
  }
}

export async function getSessionComments(userId, sessionId, options = {}) {
  try {
    const { data } = await client.get(`/sessions/${sessionId}/comments`, withAuditConfig({
      headers: authHeaders(userId),
    }, options));
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load comments'));
  }
}

export async function createSessionComment(userId, sessionId, comment) {
  const payload = typeof comment === 'string'
    ? { content: comment }
    : {
      content: comment?.content,
      ...(comment?.parentCommentId != null ? { parentCommentId: comment.parentCommentId } : {}),
      ...(comment?.replyToCommentId != null ? { replyToCommentId: comment.replyToCommentId } : {}),
    };

  try {
    const { data } = await client.post(
      `/sessions/${sessionId}/comments`,
      payload,
      { headers: authHeaders(userId) },
    );
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to add comment'));
  }
}

export async function reactToSession(userId, sessionId, type) {
  try {
    const { data } = await client.put(`/sessions/${sessionId}/reactions/${type}`, null, {
      headers: authHeaders(userId),
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to react to session'));
  }
}

export async function unreactToSession(userId, sessionId, type) {
  try {
    const { data } = await client.delete(`/sessions/${sessionId}/reactions/${type}`, {
      headers: authHeaders(userId),
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to remove reaction'));
  }
}

/** One-tap cheer for a friend's live session. Resolves true; a cooldown surfaces as an Error. */
export async function cheerSession(userId, sessionId) {
  try {
    await client.post(`/sessions/${sessionId}/cheer`, null, {
      headers: authHeaders(userId),
    });
    return true;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to send cheer'));
  }
}
