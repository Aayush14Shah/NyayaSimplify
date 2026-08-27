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
        {/* Future screens (R5–R9) will be added here as stack routes */}
        {/* <Stack.Screen name="processing" /> */}
        {/* <Stack.Screen name="results" /> */}
        {/* <Stack.Screen name="clause-detail" /> */}
        {/* <Stack.Screen name="chat" /> */}
      </Stack>
      <StatusBar style="dark" />
    </AppProvider>
  );
}
