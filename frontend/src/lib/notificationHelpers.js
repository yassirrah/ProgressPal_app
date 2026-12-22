export const formatRelativeFromNow = (value) => {
  const now = Date.now();
  const ts = new Date(value).getTime();
  const diffSeconds = Math.max(0, Math.floor((now - ts) / 1000));
  if (diffSeconds < 60) return `${diffSeconds}s ago`;
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
};

export const notificationDisplay = (notification) => {
  const actorUsername = (notification?.actorUsername || '').trim();
  const rawMessage = String(notification?.message || '').trim();
  if (!actorUsername || !rawMessage) {
    return {
      actorUsername: actorUsername || 'User',
      message: rawMessage || 'New notification',
    };
  }

  const normalizedPrefix = `${actorUsername} `;
  const message = rawMessage.startsWith(normalizedPrefix)
    ? rawMessage.slice(normalizedPrefix.length)
    : rawMessage;

  return {
    actorUsername,
    message: message || rawMessage,
  };
};

export const notificationPath = (notification) => {
  const type = String(notification?.type || '').toUpperCase();
  const resourceType = String(notification?.resourceType || '').toUpperCase();

  if (
    type === 'FRIEND_REQUEST_RECEIVED'
    || type === 'FRIEND_REQUEST_ACCEPTED'
    || resourceType === 'FRIEND_REQUEST'
  ) {
    return '/friends';
  }

  if (type.startsWith('PLANNED_SESSION') || resourceType === 'PLANNED_SESSION') {
    return '/plans';
  }

  if (type === 'CHALLENGE_INVITE' || resourceType === 'CHALLENGE') {
    return '/challenges';
  }

  if (type === 'SESSION_CHEER') {
    return '/';
  }

  if (
    type === 'SESSION_JOIN_REQUEST_ACCEPTED'
  ) {
    return '/feed';
  }

  if (
    type === 'SESSION_COMMENT'
    || type === 'SESSION_LIKE'
    || resourceType === 'COMMENT'
    || resourceType === 'REACTION'
    || resourceType === 'SESSION'
  ) {
    return '/feed';
  }

  return '/friends';
};
