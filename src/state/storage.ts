import AsyncStorage from '@react-native-async-storage/async-storage';
import type { LockData } from '../domain/types';

export type LockTarget =
  | { platform: 'ios'; selection: string | null } // FamilyActivitySelection 직렬화 값 (불투명)
  | { platform: 'android'; mode: 'full' | 'apps'; packages: string[] };

export type AppState = { version: 1; firstUseAt: number; lock: LockData; target: LockTarget };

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
