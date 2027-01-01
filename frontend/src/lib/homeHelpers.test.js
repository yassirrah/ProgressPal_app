import { describe, expect, it, vi } from 'vitest';
import {
  formatDurationLabel,
  formatTimeHmsFromMinutes,
  getMomentumStats,
  normalizeRoomMessages,
  parseTimeTargetToMinutes,
} from './homeHelpers';

describe('parseTimeTargetToMinutes', () => {
  it.each([
    ['1:30:00', 90],
    ['45m', 45],
    ['1h 30m', 90],
    ['90s', 1.5],
  ])('reads %s', (input, minutes) => {
    expect(parseTimeTargetToMinutes(input)).toBe(minutes);
  });

  it.each(['', '0m', '45', '1:75:00', 'soon', '1h later'])('rejects "%s"', (input) => {
    expect(parseTimeTargetToMinutes(input)).toBeNull();
  });
});

describe('labels', () => {
  it('spells out durations', () => {
    expect(formatDurationLabel(0)).toBe('1 minute');
    expect(formatDurationLabel(7200)).toBe('2 hours');
    expect(formatDurationLabel(5400)).toBe('1h 30m');
    expect(formatTimeHmsFromMinutes(90.5)).toBe('1:30:30');
  });
});

describe('normalizeRoomMessages', () => {
  it('drops duplicates and orders by time', () => {
    const late = { id: 2, createdAt: '2026-01-01T10:01:00Z' };
    const early = { id: 1, createdAt: '2026-01-01T10:00:00Z' };
    expect(normalizeRoomMessages({ content: [late, early, late] })).toEqual([early, late]);
    expect(normalizeRoomMessages(null)).toEqual([]);
  });
});

describe('getMomentumStats', () => {
  it('counts active days over seven calendar days, not the last 168 hours', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 0, 8, 12, 0));
    // Noon to midnight covers today and six more days; the evening of the 1st is an eighth.
    const sessions = [1, 2, 3, 4, 5, 6, 7, 8].map((day) => ({
      startedAt: new Date(2027, 0, day, day === 1 ? 20 : 9, 0).toISOString(),
    }));
    expect(getMomentumStats(sessions, []).activeDaysLast7).toBe(7);
    vi.useRealTimers();
  });
});
