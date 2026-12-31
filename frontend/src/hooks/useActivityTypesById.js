import { useEffect, useState } from 'react';
import { getActivityTypes } from '../lib/api';

export default function useActivityTypesById(currentUser) {
  const [activityTypesById, setActivityTypesById] = useState({});

  useEffect(() => {
    const loadActivityTypes = async () => {
      if (!currentUser?.id) {
        setActivityTypesById({});
        return;
      }
      try {
        const types = await getActivityTypes(currentUser.id, 'ALL');
        const next = {};
        (types || []).forEach((type) => {
          next[type.id] = type;
        });
        setActivityTypesById(next);
      } catch {
        // Keep feed usable even if activity types fail to load.
      }
    };

    loadActivityTypes();
  }, [currentUser]);

  return activityTypesById;
}
