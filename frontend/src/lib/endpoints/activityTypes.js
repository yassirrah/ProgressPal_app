import { authHeaders } from '../authStorage';
import { client, toErrorMessage, withAuditConfig } from '../apiClient';

export async function getActivityTypes(userId, scope = 'ALL', options = {}) {
  try {
    const { data } = await client.get('/activity-types', withAuditConfig({
      headers: authHeaders(userId),
      params: { scope },
    }, options));
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load activity types'));
  }
}

export async function createActivityType(userId, payload) {
  try {
    const { data } = await client.post('/activity-types', payload, {
      headers: authHeaders(userId),
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to create activity type'));
  }
}

export async function updateActivityType(id, payload) {
  try {
    const { data } = await client.put(`/activity-types/${id}`, payload);
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to update activity type'));
  }
}

export async function deleteActivityType(userId, id) {
  try {
    await client.delete(`/activity-types/${id}`, {
      headers: authHeaders(userId),
    });
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to delete activity type'));
  }
}
