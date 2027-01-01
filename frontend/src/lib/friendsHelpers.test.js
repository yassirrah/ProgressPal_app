import { describe, expect, it } from 'vitest';
import { describeLiveSession, getLiveSessionsByUser } from './friendsHelpers';

describe('getLiveSessionsByUser', () => {
  it('keeps only unfinished sessions, the newest one for each person', () => {
    const live = getLiveSessionsByUser([
      { id: 'new', userId: 'a', startedAt: '2027-01-01T10:00:00Z', endedAt: null },
      { id: 'old', userId: 'a', startedAt: '2027-01-01T08:00:00Z', endedAt: null },
      { id: 'done', userId: 'b', startedAt: '2027-01-01T09:00:00Z', endedAt: '2027-01-01T09:30:00Z' },
    ]);
    expect([...live.keys()]).toEqual(['a']);
    expect(live.get('a').id).toBe('new');
  });

  it('copes with no feed', () => {
    expect(getLiveSessionsByUser(undefined).size).toBe(0);
  });
});

describe('describeLiveSession', () => {
  it('says whether the session is running or paused', () => {
    expect(describeLiveSession({ activityTypeName: 'Reading' })).toBe('Live now · Reading');
    expect(describeLiveSession({ activityTypeName: 'Reading', paused: true })).toBe('Paused · Reading');
  });
});
