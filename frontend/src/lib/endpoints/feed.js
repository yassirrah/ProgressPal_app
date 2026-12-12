import { authHeaders } from '../authStorage';
import { client, toErrorMessage, withAuditConfig } from '../apiClient';

export async function getFeed(userId, page = 0, size = 10, options = {}) {
  try {
    const { data } = await client.get('/feed', withAuditConfig({
      headers: {
        ...authHeaders(userId),
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      },
      params: {
        page,
        size,
        _t: Date.now(),
      },
    }, options));
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load feed'));
  }
}
