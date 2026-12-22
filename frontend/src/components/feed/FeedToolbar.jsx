import PropTypes from 'prop-types';
const STATUS_FILTERS = [
  ['ALL', 'All'],
  ['LIVE', 'Live'],
  ['FINISHED', 'Finished'],
];

const FeedToolbar = ({ statusFilter, onStatusFilterChange, sortOrder, onSortOrderChange }) => (
  <section className="feed-toolbar">
    <div className="feed-status-filters" role="group" aria-label="Feed status filter">
      {STATUS_FILTERS.map(([value, label]) => (
        <button
          key={value}
          type="button"
          className={`feed-status-chip ${statusFilter === value ? 'active' : ''}`}
          onClick={() => onStatusFilterChange(value)}
          aria-pressed={statusFilter === value}
        >
          {label}
        </button>
      ))}
    </div>
    <label className="feed-sort-control">
      <span>Sort:</span>
      <select value={sortOrder} onChange={(event) => onSortOrderChange(event.target.value)}>
        <option value="RECENT">Recent</option>
        <option value="OLDEST">Oldest</option>
      </select>
    </label>
  </section>
);

FeedToolbar.propTypes = {
  statusFilter: PropTypes.string.isRequired,
  onStatusFilterChange: PropTypes.func.isRequired,
  sortOrder: PropTypes.string.isRequired,
  onSortOrderChange: PropTypes.func.isRequired,
};

export default FeedToolbar;
