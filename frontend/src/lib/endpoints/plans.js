import { authHeaders } from '../authStorage';
import { client, toErrorMessage } from '../apiClient';

async function call(request, fallback) {
  try {
    const { data } = await request();
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, fallback));
  }
}

export const getPlannedSessions = (userId) =>
  call(() => client.get('/me/planned-sessions', { headers: authHeaders(userId) }), 'Failed to load plans');

export const createPlannedSession = (userId, payload) =>
  call(() => client.post('/me/planned-sessions', payload, { headers: authHeaders(userId) }), 'Failed to create plan');

export const rsvpPlannedSession = (userId, planId, going) =>
  call(
    () => client.post(`/me/planned-sessions/${planId}/${going ? 'going' : 'decline'}`, null, { headers: authHeaders(userId) }),
    'Failed to update RSVP',
  );

export const cancelPlannedSession = (userId, planId) =>
  call(() => client.delete(`/me/planned-sessions/${planId}`, { headers: authHeaders(userId) }), 'Failed to cancel plan');
