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
import { KidneyLog } from '../types';
import { colors } from '../theme/colors';
import { fonts, textStyles } from '../theme/typography';
import { confirmDeleteEntry, showAlert } from '../utils/showAlert';
import { EditFormBar, LogItemActions } from '../components/LogItemActions';

const KidneyScreen: React.FC = () => {
  const { currentDog } = useDogContext();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [logs, setLogs] = useState<KidneyLog[]>([]);
  const [waterIntake, setWaterIntake] = useState('');
  const [urinationCount, setUrinationCount] = useState('');
  const [accidentsCount, setAccidentsCount] = useState('');
  const [notes, setNotes] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const resetForm = () => {
    setWaterIntake('');
    setUrinationCount('');
    setAccidentsCount('');
    setNotes('');
    setEditingId(null);
  };

  const startEdit = (item: KidneyLog) => {
    setEditingId(item.id);
    setWaterIntake(item.waterIntakeMl != null ? String(item.waterIntakeMl) : '');
    setUrinationCount(item.urinationCount != null ? String(item.urinationCount) : '');
    setAccidentsCount(item.accidentsCount != null ? String(item.accidentsCount) : '');
    setNotes(item.notes ?? '');
  };

  const handleDelete = (item: KidneyLog) => {
    confirmDeleteEntry(
      `the kidney log from ${new Date(item.createdAt).toLocaleDateString()}`,
      () => {
        const db = getDb();
        db.runAsync('DELETE FROM kidney_logs WHERE id = ?', [item.id])
          .then(() => {
            setLogs((prev) => prev.filter((log) => log.id !== item.id));
            if (editingId === item.id) resetForm();
          })
          .catch(() => {
            showAlert('Error', 'Could not delete kidney log.');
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
          'SELECT * FROM kidney_logs WHERE dogId = ? ORDER BY datetime(createdAt) DESC LIMIT 50',
          [currentDog.id]
        );
        const items: KidneyLog[] = rows.map((row: any) => ({
          id: row.id,
          dogId: row.dogId,
          waterIntakeMl: row.waterIntakeMl,
          urinationCount: row.urinationCount,
          accidentsCount: row.accidentsCount,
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
      showAlert('Add a dog first', 'You need a dog profile to log kidney and urinary health.');
      return;
    }
    const water = Number(waterIntake);
    const urination = Number(urinationCount);
    const accidents = Number(accidentsCount);
    const waterVal = Number.isFinite(water) ? water : null;
    const urinationVal = Number.isFinite(urination) ? urination : null;
    const accidentsVal = Number.isFinite(accidents) ? accidents : null;
    const existing = editingId ? logs.find((log) => log.id === editingId) : undefined;
    const id = editingId ?? `kidney_${Date.now()}`;
    const createdAt = existing?.createdAt ?? new Date().toISOString();
    const db = getDb();
    const savePromise = editingId
      ? db.runAsync(
          `UPDATE kidney_logs
            SET waterIntakeMl = ?, urinationCount = ?, accidentsCount = ?, notes = ?
            WHERE id = ?`,
          [waterVal, urinationVal, accidentsVal, notes || null, editingId],
        )
      : db.runAsync(
          `INSERT INTO kidney_logs
            (id, dogId, waterIntakeMl, urinationCount, accidentsCount, createdAt, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            currentDog.id,
            waterVal,
            urinationVal,
            accidentsVal,
            createdAt,
            notes || null,
          ],
        );
    savePromise
      .then(() => {
        const item: KidneyLog = {
          id,
          dogId: currentDog.id,
          waterIntakeMl: waterVal ?? undefined,
          urinationCount: urinationVal ?? undefined,
          accidentsCount: accidentsVal ?? undefined,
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
        showAlert('Error', 'Could not save kidney log.');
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
            <BrandIcon name="kidney" size={36} />
            <Text style={styles.title}>Kidney & urinary</Text>
          </View>
      <Text style={styles.subtitle}>
        Track approximate water intake, urination frequency, and accidents to support kidney or
        urinary conditions.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{editingId ? 'Edit log' : 'New log'}</Text>
        <EditFormBar visible={!!editingId} onCancel={resetForm} />
        <TextInput
          style={styles.input}
          placeholder="Water intake (ml)"
          placeholderTextColor={colors.textSecondary}
          keyboardType="numeric"
          value={waterIntake}
          onChangeText={setWaterIntake}
        />
        <TextInput
          style={styles.input}
          placeholder="Number of urinations"
          placeholderTextColor={colors.textSecondary}
          keyboardType="numeric"
          value={urinationCount}
          onChangeText={setUrinationCount}
        />
        <TextInput
          style={styles.input}
          placeholder="Number of accidents"
          placeholderTextColor={colors.textSecondary}
          keyboardType="numeric"
          value={accidentsCount}
          onChangeText={setAccidentsCount}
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
            {editingId ? 'Save changes' : 'Save kidney log'}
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
                {item.waterIntakeMl != null && (
                  <Text style={styles.listItemSub}>
                    Water intake: {item.waterIntakeMl} ml
                  </Text>
                )}
                <Text style={styles.listItemSub}>
                  Urinations: {item.urinationCount ?? '-'} · Accidents:{' '}
                  {item.accidentsCount ?? '-'}
                </Text>
                {item.notes ? <Text style={styles.listItemNote}>{item.notes}</Text> : null}
              </View>
              <LogItemActions
                onEdit={() => startEdit(item)}
                onDelete={() => handleDelete(item)}
              />
            </View>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No kidney logs yet.</Text>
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

export default KidneyScreen;

