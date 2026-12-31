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
import { AnxietyLog, AnxietyTrigger } from '../types';
import { colors } from '../theme/colors';
import { fonts, textStyles } from '../theme/typography';
import { confirmDeleteEntry, showAlert } from '../utils/showAlert';
import { EditFormBar, LogItemActions } from '../components/LogItemActions';

const TRIGGERS: AnxietyTrigger[] = ['noise', 'separation', 'visitors', 'travel', 'vet', 'other'];

const AnxietyScreen: React.FC = () => {
  const { currentDog } = useDogContext();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [logs, setLogs] = useState<AnxietyLog[]>([]);
  const [trigger, setTrigger] = useState<AnxietyTrigger>('noise');
  const [severity, setSeverity] = useState('');
  const [duration, setDuration] = useState('');
  const [notes, setNotes] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const resetForm = () => {
    setTrigger('noise');
    setSeverity('');
    setDuration('');
    setNotes('');
    setEditingId(null);
  };

  const startEdit = (item: AnxietyLog) => {
    setEditingId(item.id);
    setTrigger(item.trigger);
    setSeverity(item.severity != null ? String(item.severity) : '');
    setDuration(item.durationMinutes != null ? String(item.durationMinutes) : '');
    setNotes(item.notes ?? '');
  };

  const handleDelete = (item: AnxietyLog) => {
    confirmDeleteEntry(
      `the anxiety episode from ${new Date(item.createdAt).toLocaleDateString()}`,
      () => {
        const db = getDb();
        db.runAsync('DELETE FROM anxiety_logs WHERE id = ?', [item.id])
          .then(() => {
            setLogs((prev) => prev.filter((log) => log.id !== item.id));
            if (editingId === item.id) resetForm();
          })
          .catch(() => {
            showAlert('Error', 'Could not delete anxiety log.');
          });
      },
    );
  };

  useEffect(() => {
    if (!currentDog) {
      setLogs([]);
      return;
    }
    const load = async () => {
      const db = getDb();
      try {
        const rows = await db.getAllAsync<any>(
          'SELECT * FROM anxiety_logs WHERE dogId = ? ORDER BY datetime(createdAt) DESC LIMIT 50',
          [currentDog.id]
        );
        const items: AnxietyLog[] = rows.map((row: any) => ({
          id: row.id,
          dogId: row.dogId,
          trigger: row.trigger as AnxietyTrigger,
          severity: row.severity,
          durationMinutes: row.durationMinutes,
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

  const handleSave = () => {
    if (!currentDog) {
      showAlert('Add a dog first', 'You need a dog profile to log anxiety events.');
      return;
    }
    const sev = Number(severity);
    const sevVal = Number.isFinite(sev) && sev >= 1 && sev <= 5 ? Math.round(sev) : null;
    const dur = Number(duration);
    const durVal = Number.isFinite(dur) && dur >= 0 ? Math.round(dur) : null;
    const existing = editingId ? logs.find((log) => log.id === editingId) : undefined;
    const id = editingId ?? `anxiety_${Date.now()}`;
    const createdAt = existing?.createdAt ?? new Date().toISOString();
    const db = getDb();
    const values = [trigger, sevVal, durVal, notes || null];
    const savePromise = editingId
      ? db.runAsync(
          `UPDATE anxiety_logs
            SET trigger = ?, severity = ?, durationMinutes = ?, notes = ?
            WHERE id = ?`,
          [...values, editingId],
        )
      : db.runAsync(
          `INSERT INTO anxiety_logs
            (id, dogId, trigger, severity, durationMinutes, createdAt, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [id, currentDog.id, trigger, sevVal, durVal, createdAt, notes || null],
        );
    savePromise
      .then(() => {
        const item: AnxietyLog = {
          id,
          dogId: currentDog.id,
          trigger,
          severity: sevVal ?? undefined,
          durationMinutes: durVal ?? undefined,
          createdAt,
          notes: notes || undefined,
        };
        setLogs((prev) =>
          editingId
            ? prev.map((log) => (log.id === editingId ? item : log))
            : [item, ...prev],
        );
        resetForm();
      })
      .catch(() => {
        showAlert('Error', 'Could not save anxiety log.');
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
            <BrandIcon name="anxiety" size={36} />
            <Text style={styles.title}>Anxiety & behaviour</Text>
          </View>
      <Text style={styles.subtitle}>
        Log anxiety episodes, triggers, and severity to help your vet or behaviourist understand
        patterns.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{editingId ? 'Edit episode' : 'New episode'}</Text>
        <EditFormBar visible={!!editingId} onCancel={resetForm} />
        <Text style={styles.sectionLabel}>Trigger</Text>
        <View style={styles.toggleRow}>
          {TRIGGERS.map((opt) => {
            const active = trigger === opt;
            return (
              <TouchableOpacity
                key={opt}
                style={[styles.toggleChip, active && styles.toggleChipActive]}
                onPress={() => setTrigger(opt)}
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
          style={styles.input}
          placeholder="Severity (1–5)"
          placeholderTextColor={colors.textSecondary}
          keyboardType="numeric"
          value={severity}
          onChangeText={setSeverity}
        />
        <TextInput
          style={styles.input}
          placeholder="Duration (minutes)"
          placeholderTextColor={colors.textSecondary}
          keyboardType="numeric"
          value={duration}
          onChangeText={setDuration}
        />
        <TextInput
          style={[styles.input, styles.noteInput]}
          placeholder="Optional notes"
          placeholderTextColor={colors.textSecondary}
          value={notes}
          onChangeText={setNotes}
        />
        <TouchableOpacity style={styles.primaryButton} onPress={handleSave}>
          <Text style={styles.primaryButtonText}>
            {editingId ? 'Save changes' : 'Save episode'}
          </Text>
        </TouchableOpacity>
      </View>

        <FlatList
          data={logs}
          keyExtractor={(item) => item.id}
          style={styles.list}
          scrollEnabled={false}
          ListHeaderComponent={<Text style={styles.listTitle}>Recent episodes</Text>}
          renderItem={({ item }) => (
            <View style={styles.listItem}>
              <View style={styles.listItemBody}>
                <Text style={styles.listItemTitle}>
                  {item.trigger} – {new Date(item.createdAt).toLocaleDateString()}
                </Text>
                {item.severity != null && (
                  <Text style={styles.listItemSub}>Severity: {item.severity}/5</Text>
                )}
                {item.durationMinutes != null && (
                  <Text style={styles.listItemSub}>
                    Duration: {item.durationMinutes} minutes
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
          ListEmptyComponent={
            <Text style={styles.emptyText}>No anxiety logs yet.</Text>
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
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  toggleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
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

export default AnxietyScreen;

