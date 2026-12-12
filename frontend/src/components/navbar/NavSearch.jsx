import PropTypes from 'prop-types';

const NavSearch = ({
  fallbackSearchTargets,
  filteredSearchTargets,
  handleSearchSelect,
  handleToggleSearch,
  searchError,
  searchHintLabel,
  searchInputRef,
  searchLoading,
  searchOpen,
  searchQuery,
  searchRef,
  setSearchQuery,
}) => (
  <div className="nav-search" ref={searchRef}>
    <button
      type="button"
      className={`nav-search-button${searchOpen ? ' active' : ''}`}
      onClick={handleToggleSearch}
      aria-expanded={searchOpen}
      aria-haspopup="dialog"
      aria-label="Open search"
    >
      <svg viewBox="0 0 24 24" className="nav-search-icon" aria-hidden="true">
        <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="m16.5 16.5 4.2 4.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
    {searchOpen && (
      <div className="nav-search-panel" role="dialog" aria-label="Search">
        <div className="nav-search-input-row">
          <input
            ref={searchInputRef}
            type="search"
            className="nav-search-input"
            placeholder="Search users, friends, activity types, sessions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filteredSearchTargets.length > 0) {
                handleSearchSelect(filteredSearchTargets[0].path);
              }
            }}
          />
        </div>
        <p className="nav-search-hint">{searchHintLabel}</p>
        {searchError && <p className="nav-search-empty">{searchError}</p>}
        {!searchError && searchLoading && <p className="nav-search-empty">Searching...</p>}
        {!searchError && !searchLoading && filteredSearchTargets.length === 0 ? (
          <>
            <p className="nav-search-empty">No matches</p>
            <ul className="nav-search-results">
              {fallbackSearchTargets.map((target) => (
                <li key={target.id}>
                  <button
                    type="button"
                    className="nav-search-result-item"
                    onClick={() => handleSearchSelect(target.path)}
                  >
                    <span className="nav-search-result-main">{target.label}</span>
                    <span className="nav-search-result-sub">{target.hint}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          !searchLoading && !searchError && (
            <ul className="nav-search-results">
            {filteredSearchTargets.map((target) => (
              <li key={target.id}>
                <button
                  type="button"
                  className="nav-search-result-item"
                  onClick={() => handleSearchSelect(target.path)}
                >
                  <span className="nav-search-result-main">{target.label}</span>
                  <span className="nav-search-result-sub">{target.category} • {target.hint}</span>
                </button>
              </li>
            ))}
            </ul>
          )
        )}
      </div>
    )}
  </div>
);

NavSearch.propTypes = {
  fallbackSearchTargets: PropTypes.any,
  filteredSearchTargets: PropTypes.any,
  handleSearchSelect: PropTypes.func,
  handleToggleSearch: PropTypes.func,
  searchError: PropTypes.any,
  searchHintLabel: PropTypes.any,
  searchInputRef: PropTypes.shape({ current: PropTypes.any }),
  searchLoading: PropTypes.any,
  searchOpen: PropTypes.any,
  searchQuery: PropTypes.any,
  searchRef: PropTypes.shape({ current: PropTypes.any }),
  setSearchQuery: PropTypes.func,
};

export default NavSearch;
