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

export const getMyChallenges = (userId) =>
  call(() => client.get('/me/challenges', { headers: authHeaders(userId) }), 'Failed to load challenges');

export const createChallenge = (userId, payload) =>
  call(() => client.post('/me/challenges', payload, {
    headers: authHeaders(userId),
    // The challenge's days follow the creator's calendar.
    params: { zone: Intl.DateTimeFormat().resolvedOptions().timeZone },
  }), 'Failed to create challenge');

export const acceptChallenge = (userId, challengeId) =>
  call(() => client.post(`/me/challenges/${challengeId}/accept`, null, { headers: authHeaders(userId) }), 'Failed to join challenge');

export const declineChallenge = (userId, challengeId) =>
  call(() => client.post(`/me/challenges/${challengeId}/decline`, null, { headers: authHeaders(userId) }), 'Failed to update challenge');
