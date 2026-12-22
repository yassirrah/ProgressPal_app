import { describe, expect, it } from 'vitest';
import {
  formatDurationLabel,
  formatTimeHmsFromMinutes,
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
