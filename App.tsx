import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { DMSans_400Regular, DMSans_500Medium } from '@expo-google-fonts/dm-sans';
import RootNavigator from './src/navigation/RootNavigator';
import { DogProvider } from './src/context/DogContext';
import { colors } from './src/theme/colors';
import { installWebFocusStyles } from './src/theme/webFocusStyles';
import { requestPersistentStorage } from './src/utils/pwa';

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    DMSans_400Regular,
    DMSans_500Medium,
  });
  const ready = fontsLoaded || !!fontError;

  useEffect(() => {
    installWebFocusStyles();
    void requestPersistentStorage();
  }, []);

  useEffect(() => {
    if (ready) {
      // Fonts ready for all screens
    }
  }, [ready]);

  if (!ready) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <View style={styles.shell}>
        <View style={styles.appFrame}>
          <DogProvider>
            <RootNavigator />
            <StatusBar style="dark" />
          </DogProvider>
        </View>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  shell: {
    flex: 1,
    backgroundColor: Platform.OS === 'web' ? '#E7D8C9' : colors.background,
    alignItems: Platform.OS === 'web' ? 'center' : 'stretch',
  },
  appFrame: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 480 : undefined,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
});
