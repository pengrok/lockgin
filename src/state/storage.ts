import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppState, LockTarget } from '../domain/types';

export type { AppState, LockTarget };

const KEY = 'lockgin/state';

export async function loadState(): Promise<AppState | null> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return null;
  const parsed = JSON.parse(raw) as AppState;
  return parsed.version === 1 ? parsed : null;
}

export async function saveState(s: AppState): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(s));
}
