import PropTypes from 'prop-types';

const FilterBar = ({
  filters,
  handleFilterChange,
}) => (
  <section className="my-sessions-filter-bar" aria-label="Date range filter">
    <span className="my-sessions-filter-label">Date range</span>
    <div className="my-sessions-date-group">
      <label htmlFor="my-sessions-from">From</label>
      <input
        id="my-sessions-from"
        type="date"
        value={filters.from}
        onChange={(e) => handleFilterChange('from', e.target.value)}
      />
      <span className="my-sessions-date-separator" aria-hidden="true">to</span>
      <label htmlFor="my-sessions-to">To</label>
      <input
        id="my-sessions-to"
        type="date"
        value={filters.to}
        onChange={(e) => handleFilterChange('to', e.target.value)}
      />
    </div>
    <button
      type="button"
      className="my-sessions-filter-clear"
      onClick={() => {
        handleFilterChange('from', '');
        handleFilterChange('to', '');
      }}
    >
      Clear dates
    </button>
  </section>
);

FilterBar.propTypes = {
  filters: PropTypes.any,
  handleFilterChange: PropTypes.func,
};

export default FilterBar;
