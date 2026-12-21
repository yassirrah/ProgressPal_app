import { authHeaders } from '../authStorage';
import { client, toErrorMessage, withAuditConfig } from '../apiClient';

function buildNotificationScopeParams(baseParams = {}, options = {}) {
  const params = { ...baseParams };
  if (options.scope) params.scope = options.scope;
  return params;
}

export async function getMyNotifications(userId, page = 0, size = 12, options = {}) {
  try {
    const { data } = await client.get('/me/notifications', withAuditConfig({
      headers: authHeaders(userId),
      params: buildNotificationScopeParams({ page, size }, options),
    }, options));
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load notifications'));
  }
}

export async function getUnreadNotificationsCount(userId, options = {}) {
  try {
    const { data } = await client.get('/me/notifications/unread-count', withAuditConfig({
      headers: authHeaders(userId),
      params: buildNotificationScopeParams({}, options),
    }, options));
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load unread notifications'));
  }
}

export async function markNotificationRead(userId, notificationId) {
  try {
    const { data } = await client.patch(`/me/notifications/${notificationId}/read`, null, {
      headers: authHeaders(userId),
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to mark notification as read'));
  }
}

export async function markAllNotificationsRead(userId, options = {}) {
  try {
    const params = buildNotificationScopeParams({}, options);
    if (options.resourceId) params.resourceId = options.resourceId;
    await client.patch('/me/notifications/read-all', null, {
      headers: authHeaders(userId),
      params,
    });
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to mark all notifications as read'));
  }
}

export async function clearMyNotifications(userId) {
  try {
    await client.delete('/me/notifications', {
      headers: authHeaders(userId),
    });
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to clear notifications'));
  }
}

export async function getPushConfig(userId) {
  try {
    const { data } = await client.get('/me/push/config', { headers: authHeaders(userId) });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load push settings'));
  }
}

export async function savePushSubscription(userId, subscription) {
  try {
    await client.post('/me/push/subscriptions', subscription, { headers: authHeaders(userId) });
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to enable push notifications'));
  }
}

export async function deletePushSubscription(userId, endpoint) {
  try {
    await client.delete('/me/push/subscriptions', { headers: authHeaders(userId), data: { endpoint } });
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to disable push notifications'));
  }
}
