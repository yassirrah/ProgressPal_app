import { describe, expect, it } from 'vitest';
import { notificationDisplay, notificationPath } from './notificationHelpers';

describe('notificationDisplay', () => {
  it('does not repeat the name already shown in front of the message', () => {
    expect(notificationDisplay({ actorUsername: 'sam', message: 'sam liked your session.' }))
      .toEqual({ actorUsername: 'sam', message: 'liked your session.' });
  });

  it('copes with a missing actor', () => {
    expect(notificationDisplay({ message: 'Hello' })).toEqual({ actorUsername: 'User', message: 'Hello' });
  });
});

describe('notificationPath', () => {
  it.each([
    ['FRIEND_REQUEST_RECEIVED', '/friends'],
    ['SESSION_COMMENT', '/feed'],
    ['SESSION_CHEER', '/'],
    ['CHALLENGE_INVITE', '/challenges'],
    ['PLANNED_SESSION_REMINDER', '/plans'],
  ])('sends %s to %s', (type, path) => {
    expect(notificationPath({ type })).toBe(path);
  });
});
