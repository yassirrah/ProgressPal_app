import { authHeaders } from '../authStorage';
import { client, toErrorMessage, withAuditConfig } from '../apiClient';

/** Sent wherever the server works in days or weeks, so they are the viewer's and not UTC's. */
const viewerTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export async function getLiveSession(userId, options = {}) {
  try {
    const response = await client.get('/sessions/live', withAuditConfig({
      headers: authHeaders(userId),
      validateStatus: (status) => status === 200 || status === 204,
    }, options));
    return response.status === 204 ? null : response.data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load live session'));
  }
}

export async function createSession(userId, payload) {
  try {
    const { data } = await client.post('/sessions', payload, {
      headers: authHeaders(userId),
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to start session'));
  }
}

export async function stopSession(userId, sessionId, payload = {}) {
  try {
    const { data } = await client.patch(
      `/sessions/${sessionId}/stop`,
      payload,
      { headers: authHeaders(userId) },
    );
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to stop session'));
  }
}

export async function pauseSession(userId, sessionId) {
  try {
    const { data } = await client.patch(
      `/sessions/${sessionId}/pause`,
      null,
      { headers: authHeaders(userId) },
    );
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to pause session'));
  }
}

export async function resumeSession(userId, sessionId) {
  try {
    const { data } = await client.patch(
      `/sessions/${sessionId}/resume`,
      null,
      { headers: authHeaders(userId) },
    );
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to resume session'));
  }
}

export async function sendSessionHeartbeat(userId, sessionId, options = {}) {
  try {
    await client.patch(
      `/sessions/${sessionId}/heartbeat`,
      null,
      withAuditConfig({
        headers: authHeaders(userId),
        validateStatus: (status) => status === 204,
      }, options),
    );
  } catch (error) {
    const heartbeatError = new Error(toErrorMessage(error, 'Failed to send session heartbeat'));
    heartbeatError.status = error?.response?.status;
    throw heartbeatError;
  }
}

export async function updateSessionGoal(userId, sessionId, payload) {
  try {
    const { data } = await client.patch(
      `/sessions/${sessionId}/goal`,
      payload,
      { headers: authHeaders(userId) },
    );
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to update session goal'));
  }
}

export async function updateSessionNote(userId, sessionId, note) {
  try {
    await client.patch(
      `/sessions/${sessionId}/note`,
      { note },
      { headers: authHeaders(userId) },
    );
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to save your note'));
  }
}

export async function updateSessionProgress(userId, sessionId, payload) {
  try {
    const { data } = await client.patch(
      `/sessions/${sessionId}/progress`,
      payload,
      { headers: authHeaders(userId) },
    );
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to update session progress'));
  }
}

export async function submitSessionJoinRequest(userId, sessionId) {
  try {
    const { data } = await client.post(
      `/sessions/${sessionId}/join-requests`,
      null,
      { headers: authHeaders(userId) },
    );
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to submit join request'));
  }
}

export async function getOutgoingSessionJoinRequests(userId, filters = {}, options = {}) {
  try {
    const params = {};
    if (filters.status) params.status = filters.status;
    if (filters.liveOnly !== undefined && filters.liveOnly !== null) {
      params.liveOnly = Boolean(filters.liveOnly);
    }
    if (filters.liveOnly === undefined && filters.status === undefined) {
      params.liveOnly = true;
    }

    const { data } = await client.get('/me/join-requests/outgoing', withAuditConfig({
      headers: authHeaders(userId),
      params,
    }, options));
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load outgoing join requests'));
  }
}

export async function getIncomingSessionJoinRequests(userId, sessionId, options = {}) {
  try {
    const { data } = await client.get(`/sessions/${sessionId}/join-requests/incoming`, withAuditConfig({
      headers: authHeaders(userId),
    }, options));
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load incoming join requests'));
  }
}

export async function decideSessionJoinRequest(userId, sessionId, requestId, decision) {
  try {
    const { data } = await client.patch(
      `/sessions/${sessionId}/join-requests/${requestId}`,
      { decision },
      { headers: authHeaders(userId) },
    );
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to update join request'));
  }
}

export async function getSessionRoomState(userId, sessionId, options = {}) {
  try {
    const { data } = await client.get(`/sessions/${sessionId}/room`, withAuditConfig({
      headers: authHeaders(userId),
    }, options));
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load room state'));
  }
}

export async function getSessionRoomMessages(userId, sessionId, page = 0, size = 50, options = {}) {
  try {
    const { data } = await client.get(`/sessions/${sessionId}/room/messages`, withAuditConfig({
      headers: authHeaders(userId),
      params: { page, size },
    }, options));
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load room messages'));
  }
}

export async function postSessionRoomMessage(userId, sessionId, content) {
  try {
    const { data } = await client.post(
      `/sessions/${sessionId}/room/messages`,
      { content },
      { headers: authHeaders(userId) },
    );
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to send room message'));
  }
}

/** An accepted participant enters the room; the server starts a linked session that tracks their time. */
export async function enterSessionRoom(userId, sessionId) {
  try {
    const { data } = await client.post(`/sessions/${sessionId}/room/enter`, null, { headers: authHeaders(userId) });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to enter room'));
  }
}

/** Leaves the room and ends the participant's linked session. */
export async function leaveSessionRoom(userId, sessionId) {
  try {
    await client.post(`/sessions/${sessionId}/room/leave`, null, { headers: authHeaders(userId) });
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to leave room'));
  }
}

/** Host only: removes a participant from the room. */
export async function kickSessionRoomParticipant(userId, sessionId, participantId) {
  try {
    await client.delete(`/sessions/${sessionId}/room/participants/${participantId}`, { headers: authHeaders(userId) });
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to remove participant'));
  }
}

export async function getMySessions(userId, filters = {}, options = {}) {
  try {
    const params = { zone: viewerTimeZone() };
    const allowedKeys = ['page', 'size', 'from', 'to', 'activityTypeId', 'visibility', 'status'];

    allowedKeys.forEach((key) => {
      const value = filters[key];
      if (value === undefined || value === null || value === '') return;
      params[key] = value;
    });

    const { data } = await client.get('/me/sessions', withAuditConfig({
      headers: authHeaders(userId),
      params,
    }, options));
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load your sessions'));
  }
}

export async function getMyDashboardSummary(userId, filters = {}) {
  try {
    const params = { zone: viewerTimeZone() };
    ['from', 'to'].forEach((key) => {
      const value = filters[key];
      if (value === undefined || value === null || value === '') return;
      params[key] = value;
    });

    const { data } = await client.get('/me/dashboard/summary', {
      headers: authHeaders(userId),
      params,
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load dashboard summary'));
  }
}

export async function getMyDashboardByActivityType(userId, filters = {}) {
  try {
    const params = { zone: viewerTimeZone() };
    ['from', 'to'].forEach((key) => {
      const value = filters[key];
      if (value === undefined || value === null || value === '') return;
      params[key] = value;
    });

    const { data } = await client.get('/me/dashboard/by-activity-type', {
      headers: authHeaders(userId),
      params,
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load activity type breakdown'));
  }
}

export async function getMyDashboardTrends(userId, filters = {}) {
  try {
    const params = { zone: viewerTimeZone() };
    const allowedKeys = ['from', 'to', 'bucket', 'activityTypeId'];
    allowedKeys.forEach((key) => {
      const value = filters[key];
      if (value === undefined || value === null || value === '') return;
      params[key] = value;
    });

    const { data } = await client.get('/me/dashboard/trends', {
      headers: authHeaders(userId),
      params,
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load trends'));
  }
}

/** Reports this user's position in the 2D room and returns everyone currently present. */
export async function putSessionRoomPresence(userId, sessionId, presence, options = {}) {
  try {
    const { data } = await client.put(`/sessions/${sessionId}/room/presence`, presence, withAuditConfig({
      headers: authHeaders(userId),
    }, options));
    return Array.isArray(data) ? data : [];
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to update room presence'));
  }
}

export async function getWeeklyTarget(userId) {
  try {
    const { data } = await client.get('/me/weekly-target', {
      headers: authHeaders(userId),
      params: { zone: viewerTimeZone() },
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load weekly target'));
  }
}

export async function setWeeklyTarget(userId, targetMinutes) {
  try {
    const { data } = await client.put('/me/weekly-target', { targetMinutes }, {
      headers: authHeaders(userId),
      params: { zone: viewerTimeZone() },
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to save weekly target'));
  }
}

export async function getActivityDays(userId) {
  try {
    const { data } = await client.get('/me/activity-days', {
      headers: authHeaders(userId),
      params: { zone: viewerTimeZone() },
    });
    return Array.isArray(data) ? data : [];
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load activity'));
  }
}
