// ---------------------------------------------------------------------------
// R1 — Root Layout
// Wraps the entire app with AppProvider + Stack navigator
// ---------------------------------------------------------------------------
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppProvider } from '@/contexts/AppContext';
import { MockDataBadge } from '@/components/MockDataBadge';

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
        {/* R8 / Phase 3 — Prepare Documents (tracker + stamp-duty estimator) */}
        <Stack.Screen
          name="documents"
          options={{ animation: 'slide_from_right' }}
        />
        {/* R8 / Phase 4 — Register & Verify (tracker + office lookup) */}
        <Stack.Screen
          name="register"
          options={{ animation: 'slide_from_right' }}
        />
        {/* R8 / Phase 6 — Visit-Day Kit */}
        <Stack.Screen
          name="visit-kit"
          options={{ animation: 'slide_from_right' }}
        />
        {/* R14 — Key Dates (deadline engine) */}
        <Stack.Screen
          name="timeline"
          options={{ animation: 'slide_from_right' }}
        />
      </Stack>
      <MockDataBadge />
      <StatusBar style="dark" />
    </AppProvider>
  );
}
