// ---------------------------------------------------------------------------
// R1 — Root Layout
// Wraps the entire app with AppProvider + Stack navigator
// ---------------------------------------------------------------------------
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppProvider } from '@/contexts/AppContext';

export default function RootLayout() {
  return (
    <AppProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="scan"
          options={{
            animation: 'slide_from_bottom',
            gestureEnabled: true,
          }}
        />
        <Stack.Screen
          name="processing"
          options={{ animation: 'fade', gestureEnabled: false }}
        />
        <Stack.Screen
          name="results"
          options={{ animation: 'slide_from_right' }}
        />
        {/* Future screens (R7, R9) will be added here as stack routes */}
        {/* <Stack.Screen name="clause-detail" /> */}
        {/* <Stack.Screen name="chat" /> */}
      </Stack>
      <StatusBar style="dark" />
    </AppProvider>
  );
}
