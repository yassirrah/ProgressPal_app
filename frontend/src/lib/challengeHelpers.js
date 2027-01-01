/** A `YYYY-MM-DD` date from the API as local midnight, so no time zone can move it to another day. */
const toLocalDate = (value) => {
  const [year, month, day] = String(value).split('-').map(Number);
  return new Date(year, month - 1, day);
};

/** "Dec 28 – Jan 3", with the year added to a date outside the current one. */
export const formatDateRange = (startsOn, endsOn, { locale, today = new Date() } = {}) => (
  [startsOn, endsOn]
    .map(toLocalDate)
    .map((date) => date.toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      ...(date.getFullYear() === today.getFullYear() ? {} : { year: 'numeric' }),
    }))
    .join(' – ')
);
