import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { BrandIcon } from '../components/BrandIcon';
import { AppDateTimePicker } from '../components/AppDateTimePicker';
import { getDb } from '../db/database';
import { useDogContext } from '../context/DogContext';
import { DailyLifeLog, DailyMood } from '../types';
import { colors } from '../theme/colors';
import { textStyles } from '../theme/typography';
import { confirmDeleteEntry, showAlert } from '../utils/showAlert';
import { EditFormBar, LogItemActions } from '../components/LogItemActions';
import {
  formatWalkDistance,
  formatWalkDistanceValue,
  normalizeWalkDistanceUnit,
  toKm,
  walkDistanceUnitLabel,
  type WalkDistanceUnit,
} from '../utils/walkDistanceUnits';
import { DAILY_MOOD_STEPS, dailyMoodLabel } from '../utils/dailyMood';

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function noonOnLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0);
}

function clampToTodayOrEarlier(date: Date): Date {
  const today = startOfLocalDay(new Date());
  const selected = startOfLocalDay(date);
  return selected.getTime() > today.getTime() ? today : selected;
}

function formatLogDate(date: Date): string {
  return date.toLocaleDateString();
}

function parseOptionalNumber(value: string, min: number, max?: number): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < min) return null;
  if (max != null && num > max) return null;
  return num;
}

const DailyLifeScreen: React.FC = () => {
  const { currentDog, updateDog } = useDogContext();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [logs, setLogs] = useState<DailyLifeLog[]>([]);
  const [ateSomethingDifferent, setAteSomethingDifferent] = useState<boolean | null>(null);
  const [foodNotes, setFoodNotes] = useState('');
  const [walkMinutes, setWalkMinutes] = useState('');
  const [walkDistance, setWalkDistance] = useState('');
  const [mood, setMood] = useState<DailyMood | null>(null);
  const [notes, setNotes] = useState('');
  const [logDate, setLogDate] = useState(() => startOfLocalDay(new Date()));
  const [editingId, setEditingId] = useState<string | null>(null);
  const walkDistanceUnit = normalizeWalkDistanceUnit(currentDog?.walkDistanceUnit);

  useEffect(() => {
    if (!currentDog) {
      setLogs([]);
      return;
    }
    const load = async () => {
      const db = getDb();
      try {
        const rows = await db.getAllAsync<any>(
          'SELECT * FROM daily_life_logs WHERE dogId = ? ORDER BY datetime(createdAt) DESC LIMIT 50',
          [currentDog.id],
        );
        const items: DailyLifeLog[] = rows.map((row: any) => ({
          id: row.id,
          dogId: row.dogId,
          ateSomethingDifferent:
            row.ateSomethingDifferent == null ? null : !!row.ateSomethingDifferent,
          foodNotes: row.foodNotes,
          walkMinutes: row.walkMinutes,
          walkDistanceKm: row.walkDistanceKm,
          mood: row.mood,
          createdAt: row.createdAt,
          notes: row.notes,
        }));
        setLogs(items);
      } catch {
        // ignore
      }
    };
    void load();
  }, [currentDog]);

  const resetForm = () => {
    setAteSomethingDifferent(null);
    setFoodNotes('');
    setWalkMinutes('');
    setWalkDistance('');
    setMood(null);
    setNotes('');
    setLogDate(startOfLocalDay(new Date()));
    setEditingId(null);
  };

  const startEdit = (item: DailyLifeLog) => {
    setEditingId(item.id);
    setLogDate(clampToTodayOrEarlier(new Date(item.createdAt)));
    setAteSomethingDifferent(
      item.ateSomethingDifferent == null ? null : item.ateSomethingDifferent,
    );
    setFoodNotes(item.foodNotes ?? '');
    setWalkMinutes(item.walkMinutes != null ? String(item.walkMinutes) : '');
    setWalkDistance(
      item.walkDistanceKm != null
        ? formatWalkDistanceValue(item.walkDistanceKm, walkDistanceUnit)
        : '',
    );
    setMood(item.mood ?? null);
    setNotes(item.notes ?? '');
  };

  const handleDelete = (item: DailyLifeLog) => {
    confirmDeleteEntry(
      `the daily life log from ${new Date(item.createdAt).toLocaleDateString()}`,
      () => {
        const db = getDb();
        db.runAsync('DELETE FROM daily_life_logs WHERE id = ?', [item.id])
          .then(() => {
            setLogs((prev) => prev.filter((log) => log.id !== item.id));
            if (editingId === item.id) resetForm();
          })
          .catch(() => {
            showAlert('Error', 'Could not delete daily life log.');
          });
      },
    );
  };

  const changeWalkDistanceUnit = (next: WalkDistanceUnit) => {
    if (!currentDog || next === walkDistanceUnit) return;
    const numeric = walkDistance.trim() ? Number(walkDistance) : null;
    if (numeric != null && Number.isFinite(numeric)) {
      setWalkDistance(formatWalkDistanceValue(toKm(numeric, walkDistanceUnit), next));
    }
    void updateDog(currentDog.id, { walkDistanceUnit: next });
  };

  const handleSave = () => {
    if (!currentDog) {
      showAlert('Add a dog first', 'You need a dog profile to log daily life.');
      return;
    }

    const minutesVal = parseOptionalNumber(walkMinutes, 0, 24 * 60);
    const enteredDistance = parseOptionalNumber(walkDistance, 0);
    const distanceVal =
      enteredDistance != null ? toKm(enteredDistance, walkDistanceUnit) : null;
    const hasFood = ateSomethingDifferent != null;
    const hasWalk = minutesVal != null || distanceVal != null;
    const hasMood = mood != null;

    if (!hasFood && !hasWalk && !hasMood) {
      showAlert(
        'Add a detail',
        'Log food, a walk, or how your dog seems before saving.',
      );
      return;
    }

    if (walkMinutes.trim() && minutesVal == null) {
      showAlert('Check walk time', 'Enter walk time in minutes, up to 24 hours.');
      return;
    }
    if (walkDistance.trim() && (distanceVal == null || distanceVal > 200)) {
      showAlert(
        'Check walk length',
        `Enter walk length in ${walkDistanceUnit === 'mi' ? 'miles' : 'kilometres'}.`,
      );
      return;
    }

    const id = editingId ?? `daily_${Date.now()}`;
    const createdAt = noonOnLocalDay(logDate).toISOString();
    const db = getDb();
    const values = [
      ateSomethingDifferent == null ? null : ateSomethingDifferent ? 1 : 0,
      ateSomethingDifferent ? foodNotes.trim() || null : null,
      minutesVal != null ? Math.round(minutesVal) : null,
      distanceVal,
      mood,
      createdAt,
      notes.trim() || null,
    ];
    const savePromise = editingId
      ? db.runAsync(
          `UPDATE daily_life_logs
            SET ateSomethingDifferent = ?, foodNotes = ?, walkMinutes = ?, walkDistanceKm = ?, mood = ?, createdAt = ?, notes = ?
            WHERE id = ?`,
          [...values, editingId],
        )
      : db.runAsync(
          `INSERT INTO daily_life_logs
            (id, dogId, ateSomethingDifferent, foodNotes, walkMinutes, walkDistanceKm, mood, createdAt, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, currentDog.id, ...values],
        );
    savePromise
      .then(() => {
        const item: DailyLifeLog = {
          id,
          dogId: currentDog.id,
          ateSomethingDifferent,
          foodNotes: ateSomethingDifferent ? foodNotes.trim() || undefined : undefined,
          walkMinutes: minutesVal != null ? Math.round(minutesVal) : undefined,
          walkDistanceKm: distanceVal ?? undefined,
          mood: mood ?? undefined,
          createdAt,
          notes: notes.trim() || undefined,
        };
        setLogs((prev) => {
          const next = editingId
            ? prev.map((log) => (log.id === editingId ? item : log))
            : [item, ...prev];
          return next.sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          );
        });
        resetForm();
      })
      .catch(() => {
        showAlert('Error', 'Could not save daily life log.');
      });
  };

  return (
    <>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
      >
        <ScrollView
          style={styles.container}
          contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="chevron-back" size={28} color={colors.textPrimary} />
          </TouchableOpacity>
          <View style={styles.titleRow}>
            <BrandIcon name="dailyLife" size={36} />
            <Text style={styles.title}>Daily life</Text>
          </View>
          <Text style={styles.subtitle}>
            Note food changes, walks, and how your dog seems. These details help your vet
            see everyday patterns.
          </Text>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {editingId ? 'Edit check-in' : 'Daily check-in'}
            </Text>
            <EditFormBar visible={!!editingId} onCancel={resetForm} />
            <AppDateTimePicker
              mode="date"
              label="Date"
              value={logDate}
              displayValue={formatLogDate(logDate)}
              onChange={(next) => setLogDate(clampToTodayOrEarlier(next))}
            />

            <Text style={styles.sectionLabel}>Food</Text>
            <Text style={styles.helperText}>Did they eat anything different?</Text>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[
                  styles.toggleChip,
                  ateSomethingDifferent === false && styles.toggleChipActive,
                ]}
                onPress={() =>
                  setAteSomethingDifferent((prev) => (prev === false ? null : false))
                }
              >
                <Text
                  style={[
                    styles.toggleText,
                    ateSomethingDifferent === false && styles.toggleTextActive,
                  ]}
                >
                  Usual food
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.toggleChip,
                  ateSomethingDifferent === true && styles.toggleChipActive,
                ]}
                onPress={() =>
                  setAteSomethingDifferent((prev) => (prev === true ? null : true))
                }
              >
                <Text
                  style={[
                    styles.toggleText,
                    ateSomethingDifferent === true && styles.toggleTextActive,
                  ]}
                >
                  Something different
                </Text>
              </TouchableOpacity>
            </View>
            {ateSomethingDifferent ? (
              <TextInput
                style={styles.input}
                placeholder="What did they eat?"
                placeholderTextColor={colors.textSecondary}
                value={foodNotes}
                onChangeText={setFoodNotes}
              />
            ) : null}

            <Text style={styles.sectionLabel}>Walk</Text>
            <TextInput
              style={styles.input}
              placeholder="Walk time (minutes)"
              placeholderTextColor={colors.textSecondary}
              keyboardType="numeric"
              value={walkMinutes}
              onChangeText={setWalkMinutes}
            />
            <View style={styles.walkLengthRow}>
              <TextInput
                style={[styles.input, styles.walkLengthInput]}
                placeholder={`Walk length (${walkDistanceUnitLabel(walkDistanceUnit)})`}
                placeholderTextColor={colors.textSecondary}
                keyboardType="decimal-pad"
                value={walkDistance}
                onChangeText={setWalkDistance}
              />
              <View style={styles.unitToggle}>
                <TouchableOpacity
                  style={[
                    styles.unitChip,
                    walkDistanceUnit === 'km' && styles.unitChipActive,
                  ]}
                  onPress={() => changeWalkDistanceUnit('km')}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityState={{ selected: walkDistanceUnit === 'km' }}
                  accessibilityLabel="Use kilometres"
                >
                  <Text
                    style={[
                      styles.unitChipText,
                      walkDistanceUnit === 'km' && styles.unitChipTextActive,
                    ]}
                  >
                    km
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.unitChip,
                    walkDistanceUnit === 'mi' && styles.unitChipActive,
                  ]}
                  onPress={() => changeWalkDistanceUnit('mi')}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityState={{ selected: walkDistanceUnit === 'mi' }}
                  accessibilityLabel="Use miles"
                >
                  <Text
                    style={[
                      styles.unitChipText,
                      walkDistanceUnit === 'mi' && styles.unitChipTextActive,
                    ]}
                  >
                    miles
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.sectionLabel}>How they seem</Text>
            <View style={styles.moodRow}>
              {DAILY_MOOD_STEPS.map((step) => {
                const active = mood === step.value;
                return (
                  <TouchableOpacity
                    key={step.value}
                    style={[styles.moodChip, active && styles.moodChipActive]}
                    onPress={() => setMood((prev) => (prev === step.value ? null : step.value))}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${step.label}, ${step.value} of 5`}
                  >
                    <Text style={[styles.moodValue, active && styles.moodValueActive]}>
                      {step.value}
                    </Text>
                    <Text
                      style={[styles.moodLabel, active && styles.moodLabelActive]}
                      numberOfLines={2}
                    >
                      {step.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TextInput
              style={[styles.input, styles.noteInput]}
              placeholder="Notes"
              placeholderTextColor={colors.textSecondary}
              value={notes}
              onChangeText={setNotes}
            />
            <TouchableOpacity style={styles.primaryButton} onPress={handleSave}>
              <Text style={styles.primaryButtonText}>
                {editingId ? 'Save changes' : 'Save daily log'}
              </Text>
            </TouchableOpacity>
          </View>

          <FlatList
            data={logs}
            keyExtractor={(item) => item.id}
            style={styles.list}
            scrollEnabled={false}
            ListHeaderComponent={<Text style={styles.listTitle}>Recent logs</Text>}
            renderItem={({ item }) => (
              <View style={styles.listItem}>
                <View style={styles.listItemBody}>
                  <Text style={styles.listItemTitle}>
                    {new Date(item.createdAt).toLocaleDateString()}
                  </Text>
                  {item.mood != null && (
                    <Text style={styles.listItemSub}>How they seem: {dailyMoodLabel(item.mood)}</Text>
                  )}
                  {item.ateSomethingDifferent != null && (
                    <Text style={styles.listItemSub}>
                      Food:{' '}
                      {item.ateSomethingDifferent
                        ? item.foodNotes?.trim()
                          ? `something different · ${item.foodNotes.trim()}`
                          : 'something different'
                        : 'usual food'}
                    </Text>
                  )}
                  {(item.walkMinutes != null || item.walkDistanceKm != null) && (
                    <Text style={styles.listItemSub}>
                      Walk:{' '}
                      {[
                        item.walkMinutes != null ? `${item.walkMinutes} min` : null,
                        item.walkDistanceKm != null
                          ? formatWalkDistance(item.walkDistanceKm, walkDistanceUnit)
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  )}
                  {item.notes ? <Text style={styles.listItemNote}>{item.notes}</Text> : null}
                </View>
                <LogItemActions
                  onEdit={() => startEdit(item)}
                  onDelete={() => handleDelete(item)}
                />
              </View>
            )}
            ListEmptyComponent={<Text style={styles.emptyText}>No daily life logs yet.</Text>}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboardContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  backButton: {
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  title: {
    ...textStyles.screenTitle,
    marginBottom: 0,
  },
  subtitle: {
    ...textStyles.subtitle,
    fontSize: 14,
    marginBottom: 16,
  },
  card: {
    backgroundColor: colors.cardBackground,
    padding: 16,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 4,
    marginTop: 4,
  },
  helperText: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 8,
  },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: 12,
    backgroundColor: colors.cardBackground,
    color: colors.textPrimary,
    marginBottom: 8,
  },
  walkLengthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    paddingRight: 4,
  },
  walkLengthInput: {
    flexGrow: 0,
    flexShrink: 1,
    width: '48%',
    maxWidth: 168,
    minWidth: 0,
    marginBottom: 0,
  },
  unitToggle: {
    flexDirection: 'row',
    flexShrink: 0,
    marginLeft: 8,
  },
  unitChip: {
    minWidth: 52,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
    minHeight: 44,
  },
  unitChipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  unitChipText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  unitChipTextActive: {
    color: colors.primary,
  },
  noteInput: {
    height: 80,
    textAlignVertical: 'top',
    marginTop: 4,
  },
  toggleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  toggleChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginRight: 8,
    marginBottom: 4,
    backgroundColor: colors.cardBackground,
    minHeight: 44,
    justifyContent: 'center',
  },
  toggleChipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  toggleText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  toggleTextActive: {
    color: colors.primary,
    fontWeight: '600',
  },
  moodRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  moodChip: {
    flex: 1,
    minHeight: 58,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 2,
  },
  moodChipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  moodValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  moodValueActive: {
    color: colors.primary,
  },
  moodLabel: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  moodLabelActive: {
    color: colors.primary,
    fontWeight: '600',
  },
  primaryButton: {
    backgroundColor: colors.primary,
    paddingVertical: 10,
    borderRadius: 999,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: colors.textOnPrimary,
    fontWeight: '600',
  },
  list: {
    flex: 1,
    marginTop: 8,
  },
  listTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  listItem: {
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  listItemBody: {
    flex: 1,
  },
  listItemTitle: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  listItemSub: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  listItemNote: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 8,
  },
});

export default DailyLifeScreen;
