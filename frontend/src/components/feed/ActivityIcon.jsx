import PropTypes from 'prop-types';
import { getActivityIconKey } from '../../lib/feedHelpers';

const ActivityIcon = ({ activityName }) => {
  const iconKey = getActivityIconKey(activityName);
  if (iconKey === 'study') {
    return (
      <svg viewBox="0 0 20 20" focusable="false">
        <path d="M3 4.5h6.5a2.3 2.3 0 0 1 2 1.2V16a2.6 2.6 0 0 0-2-1H3v-10.5Zm14 0h-6.5a2.3 2.3 0 0 0-2 1.2V16a2.6 2.6 0 0 1 2-1H17v-10.5Z" />
      </svg>
    );
  }
  if (iconKey === 'fitness') {
    return (
      <svg viewBox="0 0 20 20" focusable="false">
        <path d="M2.5 8h2v4h-2V8Zm13 0h2v4h-2V8Zm-11 1.2h2.2V7h2v2.2h2.6V7h2v2.2h2.2v1.6h-2.2V13h-2v-2.2H8.7V13h-2v-2.2H4.5V9.2Z" />
      </svg>
    );
  }
  if (iconKey === 'chess') {
    return (
      <svg viewBox="0 0 20 20" focusable="false">
        <path d="M9.2 3.2a1.8 1.8 0 1 1 1.6 0V5h2l-.8 1.8h-1v1.5h1.2l-.8 1.9h-1.6v2.1h2.6v1.8H6.6v-1.8h2.6v-2.1H7.6l-.8-1.9H8V6.8H7l-.8-1.8h2v-1.8Z" />
      </svg>
    );
  }
  if (iconKey === 'coding') {
    return (
      <svg viewBox="0 0 20 20" focusable="false">
        <path d="m7 6-4 4 4 4 1.1-1.1L5.2 10l2.9-2.9L7 6Zm6 0-1.1 1.1L14.8 10l-2.9 2.9L13 14l4-4-4-4Z" />
      </svg>
    );
  }
  if (iconKey === 'run') {
    return (
      <svg viewBox="0 0 20 20" focusable="false">
        <path d="M11 3.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm1.3 3 .9 1.6 2 .8-.7 1.7-2.5-1-1-1.7-1.3 1.4L11 11v4h-2v-4.4L7.3 8.8 8.6 7l2 1.5 1.7-2Z" />
      </svg>
    );
  }
  if (iconKey === 'write') {
    return (
      <svg viewBox="0 0 20 20" focusable="false">
        <path d="m13.8 2.8 3.4 3.4-8.9 8.9H4.9v-3.4l8.9-8.9ZM3 16h14v1.8H3V16Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" focusable="false">
      <path d="M10 2.7 12 7l4.8.6-3.6 3.3 1 4.7L10 13.5 5.8 15.6l1-4.7L3.2 7.6 8 7l2-4.3Z" />
    </svg>
  );
};

ActivityIcon.propTypes = {
  activityName: PropTypes.string,
};

export default ActivityIcon;
