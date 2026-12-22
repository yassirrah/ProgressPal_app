import PropTypes from 'prop-types';
import { useModalDialog } from '../../hooks/useModalDialog';

const GoalReachedModal = ({ goalLabel, saving, onResume, onStop }) => {
  const dialogRef = useModalDialog(() => {
    if (!saving) onResume();
  });

  return (
    <div className="modal-overlay" role="presentation">
      <div
        ref={dialogRef}
        className="goal-reached-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="goal-reached-title"
      >
        <div className="goal-reached-head">
          <p className="friends-section-kicker">GOAL REACHED</p>
          <h2 id="goal-reached-title">You reached your time goal.</h2>
        </div>
        <p className="goal-reached-copy">
          Great work. You hit your target of {goalLabel}. What would you like to do next?
        </p>
        <div className="goal-reached-actions">
          <button
            type="button"
            className="compact-button"
            onClick={onResume}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Keep going'}
          </button>
          <button
            type="button"
            className="danger-outline-button compact-button"
            onClick={onStop}
            disabled={saving}
          >
            End session
          </button>
        </div>
      </div>
    </div>
  );
};

GoalReachedModal.propTypes = {
  goalLabel: PropTypes.string,
  saving: PropTypes.bool,
  onResume: PropTypes.func.isRequired,
  onStop: PropTypes.func.isRequired,
};

GoalReachedModal.defaultProps = {
  goalLabel: '',
  saving: false,
};

export default GoalReachedModal;
