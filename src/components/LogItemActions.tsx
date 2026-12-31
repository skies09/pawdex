import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';

type Props = {
  onEdit: () => void;
  onDelete: () => void;
};

export function LogItemActions({ onEdit, onDelete }: Props) {
  return (
    <View style={styles.row}>
      <TouchableOpacity
        onPress={onEdit}
        style={styles.button}
        accessibilityRole="button"
        accessibilityLabel="Edit"
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Text style={styles.editText}>Edit</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={onDelete}
        style={styles.button}
        accessibilityRole="button"
        accessibilityLabel="Delete"
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Text style={styles.deleteText}>Delete</Text>
      </TouchableOpacity>
    </View>
  );
}

export function EditFormBar({
  visible,
  onCancel,
}: {
  visible: boolean;
  onCancel: () => void;
}) {
  if (!visible) return null;
  return (
    <View style={styles.editBar}>
      <Text style={styles.editLabel}>Editing entry</Text>
      <TouchableOpacity
        onPress={onCancel}
        accessibilityRole="button"
        accessibilityLabel="Cancel edit"
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Text style={styles.cancelText}>Cancel</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginLeft: 8,
  },
  button: {
    minHeight: 44,
    justifyContent: 'center',
  },
  editText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  deleteText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.danger,
  },
  editBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  editLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
});
