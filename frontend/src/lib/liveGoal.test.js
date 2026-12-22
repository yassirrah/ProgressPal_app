import { describe, expect, it } from 'vitest';
import { buildGoalFeedback, buildGoalPayload, getLiveGoalView } from './liveGoal';

const view = (liveSession, elapsedSeconds = 0, metricProgressDraft = '') => getLiveGoalView({
  liveSession, elapsedSeconds, metricProgressDraft, liveMetricLabel: 'pages',
});

describe('buildGoalPayload', () => {
  it('turns a written time into minutes and trims the note', () => {
    expect(buildGoalPayload({ goalType: 'TIME', goalTarget: '1h30m', goalNote: ' read ' }))
      .toEqual({ goalType: 'TIME', goalTarget: 90, goalNote: 'read' });
  });

  it('keeps a metric target as a number', () => {
    expect(buildGoalPayload({ goalType: 'METRIC', goalTarget: '10', goalNote: '' }))
      .toEqual({ goalType: 'METRIC', goalTarget: 10, goalNote: null });
  });

  it('rejects a time it cannot read', () => {
    expect(() => buildGoalPayload({ goalType: 'TIME', goalTarget: 'soon' })).toThrow(/Time target/);
  });
});

describe('getLiveGoalView', () => {
  it('has nothing to show without a goal', () => {
    const result = view({ goalType: 'NONE' }, 600);
    expect(result.hasLiveGoal).toBe(false);
    expect(result.liveGoalPercentLabel).toBe('-');
  });

  it('measures a time goal by the time run', () => {
    const result = view({ goalType: 'TIME', goalTarget: 10 }, 150);
    expect(result.liveGoalPercentLabel).toBe('25%');
    expect(result.liveGoalStatusSecondaryLabel).toBe('Remaining');
    expect(result.liveTimeGoalDoneMinutes).toBe(2.5);
  });

  it('measures a metric goal by the progress typed, and reports going over', () => {
    const result = view({ goalType: 'METRIC', goalTarget: 10 }, 0, '12');
    expect(result.liveGoalProgressPct).toBe(100);
    expect(result.liveGoalStatusSecondaryLabel).toBe('Exceeded');
    expect(result.liveGoalStatusSecondaryValue).toBe('2 pages');
    expect(result.liveTimeGoalDoneMinutes).toBeNull();
  });
});

describe('buildGoalFeedback', () => {
  it('says whether the goal was reached', () => {
    const session = { goalType: 'METRIC', goalTarget: 10, goalDone: 4 };
    expect(buildGoalFeedback({ ...session, goalAchieved: false }, 'pages')).toBe('Goal not reached (4 pages / 10 pages).');
    expect(buildGoalFeedback({ goalType: 'NONE' })).toBe('Session ended.');
  });
});
