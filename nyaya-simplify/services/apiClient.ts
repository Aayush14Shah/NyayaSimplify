// ---------------------------------------------------------------------------
// NyayaSimplify — Axios instance
// "Talking to the backend: Axios (HTTP requests)" — Master Doc §6
// ---------------------------------------------------------------------------
import axios from 'axios';

const API_BASE_URL = __DEV__
  ? 'http://10.0.2.2:8000'   // Android emulator → host machine
  : 'http://localhost:8000';  // iOS simulator / device

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});
