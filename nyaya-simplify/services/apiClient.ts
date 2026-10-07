// ---------------------------------------------------------------------------
// NyayaSimplify — Axios instance
// "Talking to the backend: Axios (HTTP requests)" — Master Doc §6
// ---------------------------------------------------------------------------
import axios from 'axios';

// Reads EXPO_PUBLIC_API_URL from the app's .env file (see backend/README.md for how
// to find your laptop's LAN IP). This takes priority so a physical device on a
// hotspot/Wi-Fi always hits your real machine. If .env isn't set at all, we fall
// back to the emulator defaults so nothing breaks for anyone still on an emulator.
const ENV_URL = process.env.EXPO_PUBLIC_API_URL;
const FALLBACK_URL = __DEV__ ? 'http://[IP_ADDRESS]:8000' : 'http://localhost:8000';
const API_BASE_URL = ENV_URL ?? FALLBACK_URL;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});