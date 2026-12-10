import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useStore, type StoreApi } from 'zustand';
import { canEditLockSettings } from '../domain/lock';
import type { AndroidApp, LockEngine } from '../engine/LockEngine';
import type { LockStoreState } from '../state/store';
import { AppList } from '../ui/AppList';
import { Button, Card, colors, styles } from './ui';
import { guarded, useClock } from './useClock';

type Props = { store: StoreApi<LockStoreState>; engine: LockEngine; now?: () => number };

function Radio({ label, checked, disabled, onPress }: { label: string; checked: boolean; disabled: boolean; onPress(): void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.row, { paddingVertical: 8, opacity: disabled ? 0.5 : 1 }]}
    >
      <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.accent, backgroundColor: checked ? colors.accent : 'transparent' }} />
      <Text style={{ fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

export function TargetsScreen({ store, engine, now = Date.now }: Props) {
  const app = useStore(store, s => s.app);
  const [error, setError] = useState<string | null>(null);
  const run = guarded(setError);
  const setTarget = (t: Parameters<LockStoreState['setTarget']>[0]) => void run(() => store.getState().setTarget(t));
  const editable = canEditLockSettings(app.lock, useClock(now));
  const target = app.target;
  const [apps, setApps] = useState<AndroidApp[]>([]);

  useEffect(() => {
    if (target.platform === 'android' && engine.listAndroidApps) void engine.listAndroidApps().then(setApps);
  }, [engine, target.platform]);

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      {!editable && <Text style={styles.error}>잠금 중에는 바꿀 수 없어요</Text>}
      {editable && error && <Text style={styles.error}>{error}</Text>}

      {target.platform === 'android' ? (
        <>
          <Card>
            <Radio label="폰 전체 잠금" checked={target.mode === 'full'} disabled={!editable} onPress={() => setTarget({ ...target, mode: 'full' })} />
            <Radio label="선택한 앱만 잠금" checked={target.mode === 'apps'} disabled={!editable} onPress={() => setTarget({ ...target, mode: 'apps' })} />
            {target.mode === 'full' && <Text style={styles.label}>잠금 중에는 전화(긴급 전화 포함)만 쓸 수 있어요.</Text>}
          </Card>
          {target.mode === 'apps' && (
            <Card>
              <AppList apps={apps} value={target} disabled={!editable} onChange={v => setTarget({ ...target, allExcept: v.allExcept, packages: v.packages })} />
            </Card>
          )}
        </>
      ) : (
        <Card>
          <Text style={styles.big}>{target.selection ? '잠글 앱을 골랐어요' : '아직 잠글 앱을 고르지 않았어요'}</Text>
          <Text style={styles.label}>카테고리를 모두 체크하면 전체 선택이 되고, 쓰고 싶은 앱은 체크를 풀면 돼요.</Text>
          <Button
            label="잠글 앱 고르기"
            disabled={!editable || !engine.pickIosApps}
            onPress={async () => {
              const selection = await engine.pickIosApps!(target.selection);
              setTarget({ platform: 'ios', selection });
            }}
          />
        </Card>
      )}
    </ScrollView>
  );
}
