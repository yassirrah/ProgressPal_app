import { authHeaders } from '../authStorage';
import { client, toErrorMessage } from '../apiClient';

export async function getFriends(userId) {
  try {
    const { data } = await client.get('/friends', {
      headers: authHeaders(userId),
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load friends'));
  }
}

export async function getUserProfile(userId, targetUserId) {
  try {
    const { data } = await client.get(`/users/${targetUserId}/profile`, {
      headers: authHeaders(userId),
      params: { zone: Intl.DateTimeFormat().resolvedOptions().timeZone },
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load user profile'));
  }
}

export async function getFriendSuggestions(userId, limit = 10) {
  try {
    const { data } = await client.get('/friends/suggestions', {
      headers: authHeaders(userId),
      params: { limit },
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load friend suggestions'));
  }
}

export async function searchUsersByUsername(query, userId = null) {
  try {
    const { data } = await client.get('/users/search', {
      headers: authHeaders(userId),
      params: { q: query },
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to search users'));
  }
}

export async function sendFriendRequest(userId, receiverId) {
  try {
    await client.post('/friends/send', null, {
      headers: authHeaders(userId),
      params: { receiverId },
    });
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to send friend request'));
  }
}

export async function acceptFriendRequest(userId, requesterId) {
  try {
    await client.patch('/friends/accept', null, {
      headers: authHeaders(userId),
      params: { requesterId },
    });
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to accept friend request'));
  }
}

export async function rejectFriendRequest(userId, requesterId) {
  try {
    await client.patch('/friends/reject', null, {
      headers: authHeaders(userId),
      params: { requesterId },
    });
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to reject friend request'));
  }
}

export async function deleteFriend(userId, friendId) {
  try {
    await client.delete(`/friends/${friendId}`, {
      headers: authHeaders(userId),
    });
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to delete friend'));
  }
}

export async function getIncomingFriendRequests(userId) {
  try {
    const { data } = await client.get('/friends/requests/incoming', {
      headers: authHeaders(userId),
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load incoming requests'));
  }
}
