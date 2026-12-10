import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppState, LockTarget } from '../domain/types';

export type { AppState, LockTarget };

const KEY = 'lockgin/state';
const BACKUP_PREFIX = 'lockgin/backup/';

export async function loadState(): Promise<AppState | null> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AppState;
    if (parsed?.version === 1) return parsed;
  } catch {
    // 읽을 수 없는 데이터: 아래에서 백업
  }
  // 깨졌거나 모르는 버전: 덮어쓰기 전에 원본을 보관한다
  await AsyncStorage.setItem(`${BACKUP_PREFIX}${Date.now()}`, raw);
  return null;
}

export async function saveState(s: AppState): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(s));
}
