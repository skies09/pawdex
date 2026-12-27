import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useDogContext } from '../context/DogContext';
import type { ConditionTag } from '../types';
import { colors } from '../theme/colors';
import { textStyles } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { Card } from '../components/ui/Card';
import { Button as AppButton } from '../components/ui/Button';
import { BrandIcon, BrandIconName } from '../components/BrandIcon';

const TRACKER_CONFIG: Record<
  ConditionTag,
  {
    title: string;
    subtitle: string;
    screen: keyof RootStackParamList;
    button: string;
    icon: BrandIconName;
  }
> = {
  dailyLife: {
    title: 'Daily life',
    subtitle: 'Log food, walks, and how they seem today.',
    screen: 'DailyLife',
    button: 'Open daily life',
    icon: 'dailyLife',
  },
  heart: {
    title: 'Breathing',
    subtitle: 'Log resting breathing rate.',
    screen: 'Breathing',
    button: 'Log breathing',
    icon: 'heart',
  },
  epilepsy: {
    title: 'Seizures',
    subtitle: 'Start a seizure timer.',
    screen: 'Seizures',
    button: 'Start seizure timer',
    icon: 'seizures',
  },
  arthritis: {
    title: 'Arthritis & mobility',
    subtitle: 'Log mobility and pain scores.',
    screen: 'Arthritis',
    button: 'Open mobility',
    icon: 'arthritis',
  },
  allergy: {
    title: 'Allergies & skin',
    subtitle: 'Record flare-ups and triggers.',
    screen: 'Allergies',
    button: 'Open allergies',
    icon: 'allergies',
  },
  digestive: {
    title: 'Digestion',
    subtitle: 'Track stool, vomiting, appetite.',
    screen: 'Digestive',
    button: 'Open digestion',
    icon: 'digestion',
  },
  diabetes: {
    title: 'Diabetes',
    subtitle: 'Log insulin and glucose.',
    screen: 'Diabetes',
    button: 'Open diabetes',
    icon: 'diabetes',
  },
  kidney: {
    title: 'Kidney & urinary',
    subtitle: 'Monitor water and urination.',
    screen: 'Kidney',
    button: 'Open kidney',
    icon: 'kidney',
  },
  anxiety: {
    title: 'Anxiety & behaviour',
    subtitle: 'Track anxiety episodes.',
    screen: 'Anxiety',
    button: 'Open anxiety',
    icon: 'anxiety',
  },
};

const TrackScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { dogs, currentDogId, setCurrentDogId, currentDog, updateDog } = useDogContext();

  const conditions = currentDog?.primaryConditions ?? [];
  const canReorder = conditions.length > 1;

  const moveTracker = (fromIndex: number, toIndex: number) => {
    if (!currentDog) return;
    if (toIndex < 0 || toIndex >= conditions.length || fromIndex === toIndex) return;
    const next = [...conditions];
    const [item] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, item);
    void updateDog(currentDog.id, { primaryConditions: next });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {dogs.length > 1 && (
        <View style={styles.dogSelectorRow}>
          <Text style={styles.dogSelectorLabel}>Dog:</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dogSelectorScroll}
          >
            {dogs.map((d) => {
              const isActive = d.id === currentDogId;
              return (
                <TouchableOpacity
                  key={d.id}
                  style={[styles.dogChip, isActive && styles.dogChipActive]}
                  onPress={() => setCurrentDogId(d.id)}
                >
                  <Text style={[styles.dogChipText, isActive && styles.dogChipTextActive]}>
                    {d.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      <Text style={styles.title}>Track</Text>
      <Text style={styles.subtitle}>Log health checks and symptoms.</Text>

      {!currentDog ? (
        <Text style={styles.emptyText}>Select or add a dog in the Dogs tab.</Text>
      ) : (
        <>
          {conditions.length === 0 ? (
            <Text style={styles.emptyText}>
              No trackers selected for {currentDog.name}. Choose what to track to get started.
            </Text>
          ) : (
            <View style={styles.cards}>
              {canReorder ? (
                <Text style={styles.reorderHint}>Use the arrows to move trackers up or down.</Text>
              ) : null}
              {conditions.map((id, index) => {
                const tracker = TRACKER_CONFIG[id];
                if (!tracker) return null;
                const { title, subtitle, screen, button, icon } = tracker;
                return (
                  <Card key={id}>
                    <View style={styles.cardHeader}>
                      <BrandIcon name={icon} size={40} />
                      <View style={styles.cardHeaderText}>
                        <Text style={styles.cardTitle}>{title}</Text>
                        <Text style={styles.cardText}>{subtitle}</Text>
                      </View>
                      {canReorder ? (
                        <View style={styles.reorderControls}>
                          <TouchableOpacity
                            style={[
                              styles.reorderButton,
                              index === 0 && styles.reorderButtonDisabled,
                            ]}
                            onPress={() => moveTracker(index, index - 1)}
                            disabled={index === 0}
                            hitSlop={{ top: 8, bottom: 4, left: 8, right: 8 }}
                            accessibilityRole="button"
                            accessibilityLabel={`Move ${title} up`}
                            accessibilityState={{ disabled: index === 0 }}
                          >
                            <Ionicons
                              name="chevron-up"
                              size={16}
                              color={index === 0 ? colors.border : colors.primary}
                            />
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[
                              styles.reorderButton,
                              index === conditions.length - 1 && styles.reorderButtonDisabled,
                            ]}
                            onPress={() => moveTracker(index, index + 1)}
                            disabled={index === conditions.length - 1}
                            hitSlop={{ top: 4, bottom: 8, left: 8, right: 8 }}
                            accessibilityRole="button"
                            accessibilityLabel={`Move ${title} down`}
                            accessibilityState={{ disabled: index === conditions.length - 1 }}
                          >
                            <Ionicons
                              name="chevron-down"
                              size={16}
                              color={
                                index === conditions.length - 1 ? colors.border : colors.primary
                              }
                            />
                          </TouchableOpacity>
                        </View>
                      ) : null}
                    </View>
                    <AppButton
                      title={button}
                      onPress={() => navigation.navigate(screen)}
                      style={styles.cardButton}
                      variant="primary"
                    />
                  </Card>
                );
              })}
            </View>
          )}
          <Card style={styles.addCard}>
            <View style={styles.cardHeader}>
              <BrandIcon name="health" size={40} />
              <View style={styles.cardHeaderText}>
                <Text style={styles.cardTitle}>Add more to track</Text>
                <Text style={styles.cardText}>
                  Choose extra health areas for {currentDog.name}.
                </Text>
              </View>
            </View>
            <AppButton
              title="Choose what to track"
              onPress={() => navigation.navigate('EditDog', { dogId: currentDog.id })}
              style={styles.cardButton}
              variant="secondary"
            />
          </Card>
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 32,
  },
  dogSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  dogSelectorLabel: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  dogSelectorScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  dogChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dogChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dogChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  dogChipTextActive: {
    color: colors.textOnPrimary,
  },
  emptyText: {
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  title: {
    ...textStyles.screenTitle,
  },
  subtitle: {
    ...textStyles.subtitle,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  cards: {
    flexDirection: 'column',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  cardHeaderText: {
    flex: 1,
  },
  cardTitle: {
    ...textStyles.cardTitle,
    marginBottom: 4,
  },
  cardText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  cardButton: {
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
  },
  addCard: {
    marginTop: spacing.sm,
  },
  reorderHint: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  reorderControls: {
    flexDirection: 'column',
    gap: 2,
  },
  reorderButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  reorderButtonDisabled: {
    backgroundColor: colors.background,
  },
});

export default TrackScreen;
