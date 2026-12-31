import PropTypes from 'prop-types';
import { useRef, useState } from 'react';
import { clampFloatingTimerPosition } from '../../lib/feedHelpers';

/**
 * The draggable, collapsible timer for your own live session. Render it with `key={session.id}` so a
 * new session starts expanded, in its default place.
 */
const FloatingLiveTimer = ({ activityName, elapsed, isPaused, saving, error, onTogglePause }) => {
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);
  const [collapsed, setCollapsed] = useState(false);
  const [position, setPosition] = useState(null);
  const [dragging, setDragging] = useState(false);

  const handlePointerDown = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    const timerNode = event.currentTarget.closest('.feed-floating-live-card, .feed-floating-live-pill')
      || event.currentTarget;
    const rect = timerNode.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: rect.left,
      originY: rect.top,
      width: rect.width,
      height: rect.height,
      moved: false,
    };
    setDragging(true);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (Math.abs(deltaX) + Math.abs(deltaY) > 3) {
      drag.moved = true;
    }

    setPosition(clampFloatingTimerPosition(
      drag.originX + deltaX,
      drag.originY + deltaY,
      drag.width,
      drag.height,
    ));
  };

  const handlePointerEnd = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    suppressClickRef.current = Boolean(drag.moved);
    dragRef.current = null;
    setDragging(false);
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  const handlePillClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    setCollapsed(false);
  };

  const statusLabel = isPaused ? 'Paused' : 'Live';
  const placementClass = [position ? 'is-moved' : '', dragging ? 'is-dragging' : ''].filter(Boolean).join(' ');
  const style = position
    ? {
      '--feed-floating-live-left': `${position.x}px`,
      '--feed-floating-live-top': `${position.y}px`,
    }
    : undefined;

  if (collapsed) {
    return (
      <button
        type="button"
        className={`feed-floating-live-pill ${placementClass}${isPaused ? ' is-paused' : ''}`}
        style={style}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onClick={handlePillClick}
        aria-label={`${activityName} ${statusLabel.toLowerCase()} session, ${elapsed}. Expand live session timer`}
      >
        <span className="feed-floating-live-dot" aria-hidden="true" />
        <span className="feed-floating-live-pill-text">
          <strong>{activityName}</strong>
          <span>{statusLabel} · {elapsed}</span>
        </span>
      </button>
    );
  }

  return (
    <aside
      className={`feed-floating-live-card ${placementClass}${isPaused ? ' is-paused' : ''}`}
      style={style}
      aria-label="Current live session timer"
    >
      <div className="feed-floating-live-head">
        <div className="feed-floating-live-status">
          <span className="feed-floating-live-dot" aria-hidden="true" />
          <span>{statusLabel}</span>
        </div>
        <div className="feed-floating-live-head-actions">
          <button
            type="button"
            className="feed-floating-live-drag-handle"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            aria-label="Move live session timer"
            title="Drag timer"
          >
            <svg viewBox="0 0 16 16" focusable="false" aria-hidden="true">
              <path d="M5 4.2a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm6 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM5 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm6 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm-6 4.8a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm6 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" />
            </svg>
          </button>
          <button
            type="button"
            className="feed-floating-live-collapse"
            onClick={() => setCollapsed(true)}
            aria-label="Collapse live session timer"
          >
            <svg viewBox="0 0 16 16" focusable="false" aria-hidden="true">
              <path d="M4.2 6.2 8 10l3.8-3.8 1.1 1.1L8 12.2 3.1 7.3l1.1-1.1Z" />
            </svg>
          </button>
        </div>
      </div>
      <div className="feed-floating-live-body">
        <p className="feed-floating-live-label">Current session</p>
        <h2 className="feed-floating-live-title">{activityName}</h2>
        <p className="feed-floating-live-time" aria-live="polite">{elapsed}</p>
      </div>
      {error && (
        <p className="feed-floating-live-error" role="status">
          {error}
        </p>
      )}
      <button
        type="button"
        className="feed-floating-live-action"
        onClick={onTogglePause}
        disabled={saving}
      >
        {saving
          ? 'Saving...'
          : (isPaused ? 'Resume Session' : 'Pause Session')}
      </button>
    </aside>
  );
};

FloatingLiveTimer.propTypes = {
  activityName: PropTypes.string.isRequired,
  elapsed: PropTypes.string.isRequired,
  isPaused: PropTypes.bool.isRequired,
  saving: PropTypes.bool.isRequired,
  error: PropTypes.string,
  onTogglePause: PropTypes.func.isRequired,
};

export default FloatingLiveTimer;
