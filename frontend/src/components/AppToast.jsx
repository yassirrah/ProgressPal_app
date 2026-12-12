import PropTypes from 'prop-types';

const AppToast = ({ toast, onDismiss }) => {
  if (!toast) return null;
  return (
    <div className="app-toast" role="status" aria-live="polite">
      <span>{toast.text}</span>
      <div className="app-toast-actions">
        {toast.actionLabel && toast.onAction && (
          <button
            type="button"
            className="app-toast-button"
            onClick={() => {
              const action = toast.onAction;
              onDismiss();
              action();
            }}
          >
            {toast.actionLabel}
          </button>
        )}
        <button
          type="button"
          className="app-toast-dismiss"
          onClick={onDismiss}
          aria-label="Dismiss message"
        >
          ✕
        </button>
      </div>
    </div>
  );
};

AppToast.propTypes = {
  toast: PropTypes.shape({
    text: PropTypes.string,
    actionLabel: PropTypes.string,
    onAction: PropTypes.func,
  }),
  onDismiss: PropTypes.func.isRequired,
};

AppToast.defaultProps = {
  toast: null,
};

export default AppToast;
