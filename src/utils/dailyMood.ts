import type { DailyMood } from '../types';

export const DAILY_MOOD_STEPS: Array<{ value: DailyMood; label: string }> = [
  { value: 1, label: 'Very low' },
  { value: 2, label: 'Not good' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Great' },
];

export function dailyMoodLabel(mood?: number | null): string {
  const step = DAILY_MOOD_STEPS.find((item) => item.value === mood);
  return step ? `${step.label} (${step.value}/5)` : '—';
}
