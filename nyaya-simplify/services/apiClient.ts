// ---------------------------------------------------------------------------
// NyayaSimplify — Axios instance
// "Talking to the backend: Axios (HTTP requests)" — Master Doc §6
// ---------------------------------------------------------------------------
import axios from 'axios';
import Constants from 'expo-constants';

// EXPO_PUBLIC_API_URL (from the app's .env) wins — set it to your laptop's LAN
// IP when testing on a physical phone (see backend/readme.md).
const ENV_URL = process.env.EXPO_PUBLIC_API_URL;

const isLoopback = (host: string) =>
  host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0';

/**
 * On a phone or emulator, `localhost` is the DEVICE — not the laptop running
 * the backend — so a localhost URL can never connect and axios throws a bare
 * "Network Error" before the request ever reaches the server.
 *
 * During development the Metro bundler host (`Constants.expoConfig.hostUri`,
 * e.g. "192.168.1.5:8081") is the laptop's real address as seen from the
 * device. Reuse that host with the backend port so the app works on a physical
 * phone and on the Android emulator (10.0.2.2) with no manual .env edits.
 */
function resolveBaseUrl(): string {
  // An explicit EXPO_PUBLIC_API_URL always wins — including localhost, which is
  // the correct value when the phone is on USB with `adb reverse tcp:8000`.
  if (ENV_URL) return ENV_URL;

  const devHost = Constants.expoConfig?.hostUri?.split(':')[0];
  if (devHost && !isLoopback(devHost)) {
    return `http://${devHost}:8000`;
  }

  // Emulator default, then the same-machine fallback (web).
  return __DEV__ ? 'http://10.0.2.2:8000' : 'http://localhost:8000';
}

export const API_BASE_URL = resolveBaseUrl();

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});
