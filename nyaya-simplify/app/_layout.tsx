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
        {/* R7 — Clause detail drill-down */}
        <Stack.Screen
          name="clause-detail"
          options={{ animation: 'slide_from_right' }}
        />
        {/* R8 — Mandatory guidelines checklist */}
        <Stack.Screen
          name="checklist"
          options={{ animation: 'slide_from_right' }}
        />
        {/* R9 — Document Q&A chat */}
        <Stack.Screen
          name="chat"
          options={{ animation: 'slide_from_right' }}
        />
      </Stack>
      <StatusBar style="dark" />
    </AppProvider>
  );
}
