import { useCallback, useEffect, useRef, useState } from 'react';
import { updateSessionNote } from '../lib/api';

const SAVE_DELAY_MS = 800;

const draftKey = (sessionId) => `progresspal-live-note-${sessionId}`;

// Drafts only cover text the server does not have yet, e.g. after a failed save or a reload.
const readDraft = (sessionId) => {
  try {
    return window.localStorage.getItem(draftKey(sessionId));
  } catch {
    return null;
  }
};

const writeDraft = (sessionId, value) => {
  try {
    if (value === null) window.localStorage.removeItem(draftKey(sessionId));
    else window.localStorage.setItem(draftKey(sessionId), value);
  } catch {
    // Storage can be full or blocked; the note is still saved to the server.
  }
};

/** The private note on the live session: autosaved to the server, with a local draft as backup. */
export default function useLiveNote({ userId, liveSession }) {
  const sessionId = liveSession?.id || null;
  const [note, setNote] = useState('');
  const [saveState, setSaveState] = useState('idle');
  const entryRef = useRef(null);
  const queueRef = useRef(Promise.resolve());
  const descriptionRef = useRef('');
  descriptionRef.current = liveSession?.description || '';

  /** Saves run one at a time so an older note can never land after a newer one. */
  const saveNote = useCallback((targetSessionId, value) => {
    const run = queueRef.current.then(async () => {
      try {
        await updateSessionNote(userId, targetSessionId, value);
        if (readDraft(targetSessionId) === value) writeDraft(targetSessionId, null);
        return true;
      } catch {
        return false;
      }
    });
    queueRef.current = run;
    return run;
  }, [userId]);

  const saveEntry = useCallback(async (entry) => {
    const value = entry.value;
    if (value === entry.saved) return true;
    const ok = await saveNote(entry.sessionId, value);
    if (ok) entry.saved = value;
    if (entryRef.current === entry && entry.value === value) setSaveState(ok ? 'saved' : 'error');
    return ok;
  }, [saveNote]);

  // Load only when the session changes: polling replaces liveSession and must not undo typing.
  useEffect(() => {
    if (!sessionId) {
      entryRef.current = null;
      setNote('');
      setSaveState('idle');
      return undefined;
    }
    const saved = descriptionRef.current;
    const value = readDraft(sessionId) ?? saved;
    const entry = { sessionId, value, saved };
    entryRef.current = entry;
    setNote(value);
    setSaveState(value ? 'saved' : 'idle');
    return () => {
      void saveEntry(entry);
    };
  }, [sessionId, saveEntry]);

  useEffect(() => {
    const entry = entryRef.current;
    if (!entry || entry.value !== note || entry.value === entry.saved) return undefined;
    setSaveState('saving');
    const timeoutId = window.setTimeout(() => { void saveEntry(entry); }, SAVE_DELAY_MS);
    return () => window.clearTimeout(timeoutId);
  }, [note, sessionId, saveEntry]);

  const changeNote = useCallback((value) => {
    const entry = entryRef.current;
    if (!entry) return;
    entry.value = value;
    writeDraft(entry.sessionId, value);
    setNote(value);
  }, []);

  const flushNote = useCallback(
    () => (entryRef.current ? saveEntry(entryRef.current) : Promise.resolve(true)),
    [saveEntry],
  );

  return { note, saveState, changeNote, flushNote, saveNote };
}
