import { useEffect, useMemo, useState } from 'react';
import {
  createActivityType,
  deleteActivityType,
  getActivityTypes,
  getStoredUser,
  updateActivityType,
} from '../lib/api';
import { DEFAULT_ACTIVITY_ICON, DEFAULT_ACTIVITY_COLOR, ACTIVITY_TYPE_COLOR_STORAGE_KEY, ACTIVITY_ICON_OPTIONS, resolvePresetIconKey, loadStoredTypeColors, buildActivityTypePayload } from '../lib/activityTypeOptions';
import ActivityTypesManager from './activity-types/ActivityTypesManager';

const ActivityTypes = () => {
  const user = useMemo(() => getStoredUser(), []);
  const [loading, setLoading] = useState(() => Boolean(getStoredUser()));
  const [typeError, setTypeError] = useState('');
  const [typeSearch, setTypeSearch] = useState('');
  const [deletingType, setDeletingType] = useState(false);
  const [activityTypes, setActivityTypes] = useState([]);
  const [activityTypeColors, setActivityTypeColors] = useState(() => loadStoredTypeColors());

  const [typeEditorMode, setTypeEditorMode] = useState('create');
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeIconUrl, setNewTypeIconUrl] = useState('');
  const [newTypeColor, setNewTypeColor] = useState(DEFAULT_ACTIVITY_COLOR);
  const [newTypeMetricKind, setNewTypeMetricKind] = useState('NONE');
  const [newTypeMetricLabel, setNewTypeMetricLabel] = useState('');

  const [editTypeId, setEditTypeId] = useState('');
  const [editTypeForm, setEditTypeForm] = useState({
    name: '',
    iconUrl: '',
    color: DEFAULT_ACTIVITY_COLOR,
    metricKind: 'NONE',
    metricLabel: '',
  });

  const loadData = async () => {
    if (!user) return;
    try {
      setLoading(true);
      setTypeError('');
      const types = await getActivityTypes(user.id, 'ALL');
      setActivityTypes(types || []);
    } catch (err) {
      setTypeError(err.message || 'Failed to load activity types');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const customActivityTypes = useMemo(
    () => activityTypes.filter((type) => type.custom),
    [activityTypes],
  );

  useEffect(() => {
    if (customActivityTypes.length === 0) {
      setEditTypeId('');
      setEditTypeForm({
        name: '',
        iconUrl: '',
        color: DEFAULT_ACTIVITY_COLOR,
        metricKind: 'NONE',
        metricLabel: '',
      });
      return;
    }

    const selectedType = customActivityTypes.find((type) => type.id === editTypeId);
    if (selectedType) return;

    const first = customActivityTypes[0];
    setEditTypeId(first.id);
    setEditTypeForm({
      name: first.name || '',
      iconUrl: first.iconUrl || '',
      color: activityTypeColors[first.id] || DEFAULT_ACTIVITY_COLOR,
      metricKind: first.metricKind || 'NONE',
      metricLabel: first.metricLabel || '',
    });
  }, [activityTypeColors, customActivityTypes, editTypeId]);

  const filteredCustomTypes = useMemo(() => {
    const q = typeSearch.trim().toLowerCase();
    if (!q) return customActivityTypes;
    return customActivityTypes.filter((type) => (type.name || '').toLowerCase().includes(q));
  }, [customActivityTypes, typeSearch]);

  const isEditingType = typeEditorMode === 'edit' && !!editTypeId;
  const activeTypeName = isEditingType ? editTypeForm.name : newTypeName;
  const activeTypeIconUrl = isEditingType ? (editTypeForm.iconUrl || '') : newTypeIconUrl;
  const activeTypeColor = isEditingType ? (editTypeForm.color || DEFAULT_ACTIVITY_COLOR) : newTypeColor;
  const activeTypeMetricKind = isEditingType ? editTypeForm.metricKind : newTypeMetricKind;
  const activeTypeMetricLabel = isEditingType ? editTypeForm.metricLabel : newTypeMetricLabel;
  const selectedEditType = customActivityTypes.find((type) => type.id === editTypeId) || null;
  const activeIconKey = useMemo(() => resolvePresetIconKey(activeTypeIconUrl), [activeTypeIconUrl]);
  const hasLegacyCustomIcon = activeTypeIconUrl.trim() !== '' && !activeIconKey;
  const activeIconOption = ACTIVITY_ICON_OPTIONS.find((option) => option.key === activeIconKey) || null;
  const activeIconGlyph = activeIconOption?.emoji || (hasLegacyCustomIcon ? '🖼️' : DEFAULT_ACTIVITY_ICON);
  const measurementHelpText = useMemo(() => {
    if (activeTypeMetricKind === 'INTEGER') {
      return 'Tracks whole-number progress updates (for example pages, reps, tasks).';
    }
    if (activeTypeMetricKind === 'DECIMAL') {
      return 'Tracks decimal progress updates (for example km, miles, hours).';
    }
    return 'Tracks elapsed time only (no extra metric input required).';
  }, [activeTypeMetricKind]);

  const getTypeColor = (typeId) => activityTypeColors[typeId] || DEFAULT_ACTIVITY_COLOR;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(ACTIVITY_TYPE_COLOR_STORAGE_KEY, JSON.stringify(activityTypeColors));
    } catch {
      // Ignore storage write failures to keep the editor usable.
    }
  }, [activityTypeColors]);

  const handleCreateNewTypeMode = () => {
    setTypeEditorMode('create');
    setTypeError('');
    setNewTypeName('');
    setNewTypeIconUrl('');
    setNewTypeColor(DEFAULT_ACTIVITY_COLOR);
    setNewTypeMetricKind('NONE');
    setNewTypeMetricLabel('');
  };

  const handleEditTypeSelection = (id) => {
    setEditTypeId(id);
    setTypeEditorMode('edit');
    setTypeError('');
    const selectedType = customActivityTypes.find((type) => type.id === id);
    if (!selectedType) return;
    setEditTypeForm({
      name: selectedType.name || '',
      iconUrl: selectedType.iconUrl || '',
      color: getTypeColor(selectedType.id),
      metricKind: selectedType.metricKind || 'NONE',
      metricLabel: selectedType.metricLabel || '',
    });
  };

  const updateActiveTypeField = (field, value) => {
    setTypeError('');
    if (isEditingType) {
      setEditTypeForm((prev) => ({ ...prev, [field]: value }));
      return;
    }
    if (field === 'name') setNewTypeName(value);
    if (field === 'iconUrl') setNewTypeIconUrl(value);
    if (field === 'color') setNewTypeColor(value);
    if (field === 'metricKind') {
      setNewTypeMetricKind(value);
      if (value === 'NONE') setNewTypeMetricLabel('');
    }
    if (field === 'metricLabel') setNewTypeMetricLabel(value);
  };

  const handleCreateType = async (e) => {
    e.preventDefault();
    if (!user) return;

    try {
      setTypeError('');
      const created = await createActivityType(
        user.id,
        buildActivityTypePayload({
          name: newTypeName,
          iconUrl: newTypeIconUrl,
          metricKind: newTypeMetricKind,
          metricLabel: newTypeMetricLabel,
        }),
      );
      if (created?.id) {
        setActivityTypeColors((prev) => ({ ...prev, [created.id]: newTypeColor }));
      }
      handleCreateNewTypeMode();
      await loadData();
    } catch (err) {
      setTypeError(err.message || 'Failed to create activity type');
    }
  };

  const handleUpdateType = async (e) => {
    e.preventDefault();
    if (!editTypeId) return;

    try {
      setTypeError('');
      const updated = await updateActivityType(
        editTypeId,
        buildActivityTypePayload({
          name: editTypeForm.name,
          iconUrl: editTypeForm.iconUrl,
          metricKind: editTypeForm.metricKind,
          metricLabel: editTypeForm.metricLabel,
        }),
      );
      setActivityTypeColors((prev) => ({
        ...prev,
        [updated?.id || editTypeId]: activeTypeColor,
      }));
      await loadData();
    } catch (err) {
      const raw = err.message || 'Failed to update activity type';
      if (raw.toLowerCase().includes('cannot be changed once used')) {
        setTypeError("You can't change the measurement type after you've logged sessions with it.");
      } else {
        setTypeError(raw);
      }
    }
  };

  const handleDeleteType = async () => {
    if (!user || !editTypeId) return;
    const selected = customActivityTypes.find((type) => type.id === editTypeId);
    const typeName = selected?.name || 'this activity type';
    const confirmed = window.confirm(`Delete "${typeName}"?`);
    if (!confirmed) return;

    try {
      setDeletingType(true);
      setTypeError('');
      await deleteActivityType(user.id, editTypeId);
      setTypeEditorMode('create');
      setEditTypeId('');
      setEditTypeForm({
        name: '',
        iconUrl: '',
        color: DEFAULT_ACTIVITY_COLOR,
        metricKind: 'NONE',
        metricLabel: '',
      });
      setActivityTypeColors((prev) => {
        const next = { ...prev };
        delete next[editTypeId];
        return next;
      });
      await loadData();
    } catch (err) {
      const raw = err.message || 'Failed to delete activity type';
      if (raw.toLowerCase().includes('in use')) {
        setTypeError('You cannot delete this activity type because it already has sessions.');
      } else {
        setTypeError(raw);
      }
    } finally {
      setDeletingType(false);
    }
  };

  const handleTypeFormSubmit = async (e) => {
    if (isEditingType) {
      await handleUpdateType(e);
      return;
    }
    await handleCreateType(e);
  };

  return (
    <div className="home-stack activity-types-page">
      <header className="activity-types-page-head">
        <h1 className="page-title">Activity Types</h1>
        <p className="activity-types-page-subtitle">Create focused categories and track sessions with cleaner structure.</p>
      </header>
      {!user && <p>Please <a href="/login">login</a> to manage your activity types.</p>}
      {loading && <p>Loading...</p>}

      {user && !loading && (
        <ActivityTypesManager
          activeIconGlyph={activeIconGlyph}
          activeIconKey={activeIconKey}
          activeTypeColor={activeTypeColor}
          activeTypeMetricKind={activeTypeMetricKind}
          activeTypeMetricLabel={activeTypeMetricLabel}
          activeTypeName={activeTypeName}
          customActivityTypes={customActivityTypes}
          deletingType={deletingType}
          editTypeId={editTypeId}
          filteredCustomTypes={filteredCustomTypes}
          getTypeColor={getTypeColor}
          handleCreateNewTypeMode={handleCreateNewTypeMode}
          handleDeleteType={handleDeleteType}
          handleEditTypeSelection={handleEditTypeSelection}
          handleTypeFormSubmit={handleTypeFormSubmit}
          hasLegacyCustomIcon={hasLegacyCustomIcon}
          isEditingType={isEditingType}
          measurementHelpText={measurementHelpText}
          selectedEditType={selectedEditType}
          setTypeSearch={setTypeSearch}
          typeError={typeError}
          typeSearch={typeSearch}
          updateActiveTypeField={updateActiveTypeField}
        />
      )}
    </div>
  );
};

export default ActivityTypes;
