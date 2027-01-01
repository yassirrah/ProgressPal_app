import { describe, expect, it } from 'vitest';
import { formatDateRange } from './challengeHelpers';

const options = { locale: 'en-US', today: new Date(2027, 0, 5) };

describe('formatDateRange', () => {
  it('leaves out the current year', () => {
    expect(formatDateRange('2027-01-01', '2027-01-14', options)).toBe('Jan 1 – Jan 14');
  });

  it('names the year of a date outside the current one', () => {
    expect(formatDateRange('2026-12-28', '2027-01-03', options)).toBe('Dec 28, 2026 – Jan 3');
  });
});
