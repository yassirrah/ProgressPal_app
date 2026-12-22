import { useEffect, useRef } from 'react';

const TABBABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

/**
 * Keyboard behaviour of a modal dialog: focus moves in when it opens, Tab stays inside, Escape closes,
 * and focus returns to where it was. Attach the returned ref to the dialog element.
 */
export function useModalDialog(onEscape) {
  const dialogRef = useRef(null);
  const escapeRef = useRef(onEscape);

  useEffect(() => {
    escapeRef.current = onEscape;
  }, [onEscape]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement;
    const tabbable = () => [...dialog.querySelectorAll(TABBABLE)];
    (dialog.querySelector('[data-autofocus]') || tabbable()[0])?.focus();

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        escapeRef.current?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = tabbable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const inside = dialog.contains(document.activeElement);
      if (event.shiftKey && (!inside || document.activeElement === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (!inside || document.activeElement === last)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      // The button that opened the dialog may be gone, for example after ending a session.
      const target = opener?.isConnected && opener !== document.body ? opener : document.getElementById('main-content');
      target?.focus();
    };
  }, []);

  return dialogRef;
}
