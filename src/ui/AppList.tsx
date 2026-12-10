import { Pressable, Text, View } from 'react-native';
import type { AndroidApp } from '../engine/LockEngine';
import { colors, styles } from '../screens/ui';

type Props = { apps: AndroidApp[]; selected: string[]; onChange(selected: string[]): void; disabled: boolean };

function Check({ label, checked, disabled, onPress }: { label: string; checked: boolean; disabled: boolean; onPress(): void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.row, { paddingVertical: 10, opacity: disabled ? 0.5 : 1 }]}
    >
      <View style={{ width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: colors.accent, backgroundColor: checked ? colors.accent : 'transparent' }} />
      <Text style={{ fontSize: 16, color: colors.text }}>{label}</Text>
    </Pressable>
  );
}

/** Android 앱 목록: 전체 선택 후 필요 없는 앱만 체크 해제 */
export function AppList({ apps, selected, onChange, disabled }: Props) {
  const all = apps.length > 0 && apps.every(a => selected.includes(a.packageName));
  const toggle = (pkg: string) =>
    onChange(selected.includes(pkg) ? selected.filter(p => p !== pkg) : apps.map(a => a.packageName).filter(p => p === pkg || selected.includes(p)));
  return (
    <View>
      <Check label="전체 선택" checked={all} disabled={disabled} onPress={() => onChange(all ? [] : apps.map(a => a.packageName))} />
      <View style={{ height: 1, backgroundColor: colors.line }} />
      {apps.map(a => (
        <Check key={a.packageName} label={a.label} checked={selected.includes(a.packageName)} disabled={disabled} onPress={() => toggle(a.packageName)} />
      ))}
    </View>
  );
}
