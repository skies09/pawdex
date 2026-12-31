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
import { getDb } from '../db/database';
import { useDogContext } from '../context/DogContext';
import { GlucoseReading, InsulinLog } from '../types';
import { colors } from '../theme/colors';
import { fonts, textStyles } from '../theme/typography';
import { confirmDeleteEntry, showAlert } from '../utils/showAlert';
import { EditFormBar, LogItemActions } from '../components/LogItemActions';

const DiabetesScreen: React.FC = () => {
  const { currentDog } = useDogContext();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [insulinLogs, setInsulinLogs] = useState<InsulinLog[]>([]);
  const [glucoseLogs, setGlucoseLogs] = useState<GlucoseReading[]>([]);

  const [insulinDose, setInsulinDose] = useState('');
  const [insulinRelation, setInsulinRelation] =
    useState<InsulinLog['relationToMeal'] | ''>('');
  const [insulinNotes, setInsulinNotes] = useState('');

  const [glucoseValue, setGlucoseValue] = useState('');
  const [glucoseNotes, setGlucoseNotes] = useState('');
  const [editingInsulinId, setEditingInsulinId] = useState<string | null>(null);
  const [editingGlucoseId, setEditingGlucoseId] = useState<string | null>(null);

  const resetInsulinForm = () => {
    setInsulinDose('');
    setInsulinRelation('');
    setInsulinNotes('');
    setEditingInsulinId(null);
  };

  const resetGlucoseForm = () => {
    setGlucoseValue('');
    setGlucoseNotes('');
    setEditingGlucoseId(null);
  };

  const startEditInsulin = (item: InsulinLog) => {
    setEditingInsulinId(item.id);
    setInsulinDose(String(item.doseUnits));
    setInsulinRelation(item.relationToMeal ?? '');
    setInsulinNotes(item.notes ?? '');
  };

  const startEditGlucose = (item: GlucoseReading) => {
    setEditingGlucoseId(item.id);
    setGlucoseValue(String(item.value));
    setGlucoseNotes(item.notes ?? '');
  };

  const handleDeleteInsulin = (item: InsulinLog) => {
    confirmDeleteEntry(
      `the insulin dose from ${new Date(item.givenAt).toLocaleDateString()}`,
      () => {
        const db = getDb();
        db.runAsync('DELETE FROM insulin_logs WHERE id = ?', [item.id])
          .then(() => {
            setInsulinLogs((prev) => prev.filter((log) => log.id !== item.id));
            if (editingInsulinId === item.id) resetInsulinForm();
          })
          .catch(() => {
            showAlert('Error', 'Could not delete insulin log.');
          });
      },
    );
  };

  const handleDeleteGlucose = (item: GlucoseReading) => {
    confirmDeleteEntry(
      `the glucose reading from ${new Date(item.takenAt).toLocaleString()}`,
      () => {
        const db = getDb();
        db.runAsync('DELETE FROM glucose_readings WHERE id = ?', [item.id])
          .then(() => {
            setGlucoseLogs((prev) => prev.filter((log) => log.id !== item.id));
            if (editingGlucoseId === item.id) resetGlucoseForm();
          })
          .catch(() => {
            showAlert('Error', 'Could not delete glucose reading.');
          });
      },
    );
  };

  useEffect(() => {
    if (!currentDog) {
      setInsulinLogs([]);
      setGlucoseLogs([]);
      return;
    }
    const load = async () => {
      const db = getDb();
      try {
        const insulinRows = await db.getAllAsync<any>(
          'SELECT * FROM insulin_logs WHERE dogId = ? ORDER BY datetime(givenAt) DESC LIMIT 50',
          [currentDog.id]
        );
        const insulinItems: InsulinLog[] = insulinRows.map((row: any) => ({
          id: row.id,
          dogId: row.dogId,
          doseUnits: row.doseUnits,
          givenAt: row.givenAt,
          relationToMeal: row.relationToMeal,
          notes: row.notes,
        }));
        setInsulinLogs(insulinItems);

        const glucoseRows = await db.getAllAsync<any>(
          'SELECT * FROM glucose_readings WHERE dogId = ? ORDER BY datetime(takenAt) DESC LIMIT 50',
          [currentDog.id]
        );
        const glucoseItems: GlucoseReading[] = glucoseRows.map((row: any) => ({
          id: row.id,
          dogId: row.dogId,
          value: row.value,
          takenAt: row.takenAt,
          notes: row.notes,
        }));
        setGlucoseLogs(glucoseItems);
      } catch {
        // ignore
      }
    };
    void load();
  }, [currentDog]);

  const handleSaveInsulin = () => {
    if (!currentDog) {
      showAlert('Add a dog first', 'You need a dog profile to log insulin doses.');
      return;
    }
    const dose = Number(insulinDose);
    if (!Number.isFinite(dose) || dose <= 0) {
      showAlert('Enter dose', 'Please enter a positive insulin dose in units.');
      return;
    }
    const existing = editingInsulinId
      ? insulinLogs.find((log) => log.id === editingInsulinId)
      : undefined;
    const id = editingInsulinId ?? `insulin_${Date.now()}`;
    const givenAt = existing?.givenAt ?? new Date().toISOString();
    const db = getDb();
    const savePromise = editingInsulinId
      ? db.runAsync(
          'UPDATE insulin_logs SET doseUnits = ?, relationToMeal = ?, notes = ? WHERE id = ?',
          [dose, insulinRelation || null, insulinNotes || null, editingInsulinId],
        )
      : db.runAsync(
          'INSERT INTO insulin_logs (id, dogId, doseUnits, givenAt, relationToMeal, notes) VALUES (?, ?, ?, ?, ?, ?)',
          [
            id,
            currentDog.id,
            dose,
            givenAt,
            insulinRelation || null,
            insulinNotes || null,
          ],
        );
    savePromise
      .then(() => {
        const item: InsulinLog = {
          id,
          dogId: currentDog.id,
          doseUnits: dose,
          givenAt,
          relationToMeal: insulinRelation || undefined,
          notes: insulinNotes || undefined,
        };
        setInsulinLogs((prev) =>
          editingInsulinId
            ? prev.map((log) => (log.id === editingInsulinId ? item : log))
            : [item, ...prev],
        );
        resetInsulinForm();
      })
      .catch(() => {
        showAlert('Error', 'Could not save insulin log.');
      });
  };

  const handleSaveGlucose = () => {
    if (!currentDog) {
      showAlert('Add a dog first', 'You need a dog profile to log glucose readings.');
      return;
    }
    const value = Number(glucoseValue);
    if (!Number.isFinite(value) || value <= 0) {
      showAlert('Enter value', 'Please enter a positive glucose value.');
      return;
    }
    const existing = editingGlucoseId
      ? glucoseLogs.find((log) => log.id === editingGlucoseId)
      : undefined;
    const id = editingGlucoseId ?? `glucose_${Date.now()}`;
    const takenAt = existing?.takenAt ?? new Date().toISOString();
    const db = getDb();
    const savePromise = editingGlucoseId
      ? db.runAsync(
          'UPDATE glucose_readings SET value = ?, notes = ? WHERE id = ?',
          [value, glucoseNotes || null, editingGlucoseId],
        )
      : db.runAsync(
          'INSERT INTO glucose_readings (id, dogId, value, takenAt, notes) VALUES (?, ?, ?, ?, ?)',
          [id, currentDog.id, value, takenAt, glucoseNotes || null],
        );
    savePromise
      .then(() => {
        const item: GlucoseReading = {
          id,
          dogId: currentDog.id,
          value,
          takenAt,
          notes: glucoseNotes || undefined,
        };
        setGlucoseLogs((prev) =>
          editingGlucoseId
            ? prev.map((log) => (log.id === editingGlucoseId ? item : log))
            : [item, ...prev],
        );
        resetGlucoseForm();
      })
      .catch(() => {
        showAlert('Error', 'Could not save glucose reading.');
      });
  };

  const relationOptions: Array<NonNullable<InsulinLog['relationToMeal']>> = [
    'before',
    'after',
    'with',
    'other',
  ];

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
            <BrandIcon name="diabetes" size={36} />
            <Text style={styles.title}>Diabetes</Text>
          </View>
      <Text style={styles.subtitle}>
        Track insulin doses and optional blood glucose readings. Use this alongside your vet&apos;s
        instructions.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          {editingInsulinId ? 'Edit insulin dose' : 'Insulin dose'}
        </Text>
        <EditFormBar visible={!!editingInsulinId} onCancel={resetInsulinForm} />
        <TextInput
          style={styles.input}
          placeholder="Dose (units)"
          placeholderTextColor={colors.textSecondary}
          keyboardType="numeric"
          value={insulinDose}
          onChangeText={setInsulinDose}
        />
        <Text style={styles.sectionLabel}>Relation to meal</Text>
        <View style={styles.toggleRow}>
          {relationOptions.map((opt) => {
            const active = insulinRelation === opt;
            return (
              <TouchableOpacity
                key={opt}
                style={[styles.toggleChip, active && styles.toggleChipActive]}
                onPress={() => setInsulinRelation(opt)}
              >
                <Text
                  style={[styles.toggleText, active && styles.toggleTextActive]}
                >
                  {opt}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <TextInput
          style={[styles.input, styles.noteInput]}
          placeholder="Optional notes"
          placeholderTextColor={colors.textSecondary}
          value={insulinNotes}
          onChangeText={setInsulinNotes}
        />
        <TouchableOpacity style={styles.primaryButton} onPress={handleSaveInsulin}>
          <Text style={styles.primaryButtonText}>
            {editingInsulinId ? 'Save changes' : 'Save insulin dose'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          {editingGlucoseId ? 'Edit glucose reading' : 'Glucose reading'}
        </Text>
        <EditFormBar visible={!!editingGlucoseId} onCancel={resetGlucoseForm} />
        <TextInput
          style={styles.input}
          placeholder="Value (e.g. mg/dL)"
          placeholderTextColor={colors.textSecondary}
          keyboardType="numeric"
          value={glucoseValue}
          onChangeText={setGlucoseValue}
        />
        <TextInput
          style={[styles.input, styles.noteInput]}
          placeholder="Optional notes"
          placeholderTextColor={colors.textSecondary}
          value={glucoseNotes}
          onChangeText={setGlucoseNotes}
        />
        <TouchableOpacity style={styles.primaryButton} onPress={handleSaveGlucose}>
          <Text style={styles.primaryButtonText}>
            {editingGlucoseId ? 'Save changes' : 'Save reading'}
          </Text>
        </TouchableOpacity>
      </View>

        <FlatList
          data={insulinLogs}
          keyExtractor={(item) => item.id}
          style={styles.list}
          scrollEnabled={false}
          ListHeaderComponent={<Text style={styles.listTitle}>Recent insulin doses</Text>}
          renderItem={({ item }) => (
            <View style={styles.listItem}>
              <View style={styles.listItemBody}>
                <Text style={styles.listItemTitle}>
                  {item.doseUnits} units –{' '}
                  {new Date(item.givenAt).toLocaleDateString()}
                </Text>
                {item.relationToMeal && (
                  <Text style={styles.listItemSub}>
                    Relation to meal: {item.relationToMeal}
                  </Text>
                )}
                {item.notes ? <Text style={styles.listItemNote}>{item.notes}</Text> : null}
              </View>
              <LogItemActions
                onEdit={() => startEditInsulin(item)}
                onDelete={() => handleDeleteInsulin(item)}
              />
            </View>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No insulin doses logged yet.</Text>
          }
        />

        <FlatList
          data={glucoseLogs}
          keyExtractor={(item) => item.id}
          style={styles.list}
          scrollEnabled={false}
          ListHeaderComponent={<Text style={styles.listTitle}>Recent glucose readings</Text>}
          renderItem={({ item }) => (
            <View style={styles.listItem}>
              <View style={styles.listItemBody}>
                <Text style={styles.listItemTitle}>
                  {item.value} – {new Date(item.takenAt).toLocaleString()}
                </Text>
                {item.notes ? <Text style={styles.listItemNote}>{item.notes}</Text> : null}
              </View>
              <LogItemActions
                onEdit={() => startEditGlucose(item)}
                onDelete={() => handleDeleteGlucose(item)}
              />
            </View>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No glucose readings logged yet.</Text>
          }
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
  noteInput: {
    height: 80,
    textAlignVertical: 'top',
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  toggleRow: {
    flexDirection: 'row',
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  toggleChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginRight: 8,
    marginBottom: 4,
    backgroundColor: colors.cardBackground,
  },
  toggleChipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  toggleText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  toggleTextActive: {
    color: colors.primary,
    fontWeight: '600',
  },
  primaryButton: {
    backgroundColor: colors.primary,
    paddingVertical: 10,
    borderRadius: 999,
    alignItems: 'center',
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

export default DiabetesScreen;

