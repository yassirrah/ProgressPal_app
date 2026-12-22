import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { deletePushSubscription, getPushConfig, savePushSubscription } from '../../lib/api';
import { getExistingSubscription, isPushSupported, subscribeToPush } from '../../lib/push';

const PushToggle = ({ userId }) => {
  const [config, setConfig] = useState(null);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userId || !isPushSupported()) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const cfg = await getPushConfig(userId);
        if (cancelled) return;
        setConfig(cfg);
        if (cfg.enabled) {
          const existing = await getExistingSubscription();
          if (!cancelled) setEnabled(!!existing && Notification.permission === 'granted');
        }
      } catch {
        // Push is optional; hide the toggle if it can't be loaded.
      }
    })();
    return () => { cancelled = true; };
  }, [userId]);

  if (!config?.enabled) return null;

  const toggle = async () => {
    setBusy(true);
    setError('');
    try {
      if (enabled) {
        const existing = await getExistingSubscription();
        if (existing) {
          await deletePushSubscription(userId, existing.endpoint);
          await existing.unsubscribe();
        }
        setEnabled(false);
      } else {
        const subscription = await subscribeToPush(config.publicKey);
        await savePushSubscription(userId, subscription.toJSON());
        setEnabled(true);
      }
    } catch (err) {
      setError(err.message || 'Could not update push notifications');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="nav-notifications-push">
      <label>
        <input type="checkbox" checked={enabled} disabled={busy} onChange={toggle} />
        <span>Push notifications on this device</span>
      </label>
      {error && <p className="nav-notifications-error">{error}</p>}
    </div>
  );
};

PushToggle.propTypes = {
  userId: PropTypes.string,
};

export default PushToggle;
