import { Pressable, Text, View } from 'react-native';
import type { AndroidApp } from '../engine/LockEngine';
import { colors, styles } from '../screens/ui';

/** allExcept=true면 packages는 잠그지 않을 앱(예외), false면 잠글 앱 */
export type AppSelection = { allExcept: boolean; packages: string[] };

type Props = { apps: AndroidApp[]; value: AppSelection; onChange(v: AppSelection): void; disabled: boolean };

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

/** Android 앱 목록: 전체 선택 = 전부 잠금(나중에 설치한 앱 포함), 필요 없는 앱만 체크 해제 */
export function AppList({ apps, value, onChange, disabled }: Props) {
  const { allExcept, packages } = value;
  const isChecked = (pkg: string) => (allExcept ? !packages.includes(pkg) : packages.includes(pkg));
  const all = allExcept && packages.length === 0;
  const toggle = (pkg: string) => {
    const next = packages.includes(pkg) ? packages.filter(p => p !== pkg) : [...packages, pkg];
    onChange({ allExcept, packages: next });
  };
  return (
    <View>
      <Check label="전체 선택" checked={all} disabled={disabled} onPress={() => onChange(all ? { allExcept: false, packages: [] } : { allExcept: true, packages: [] })} />
      <View style={{ height: 1, backgroundColor: colors.line }} />
      {apps.map(a => (
        <Check key={a.packageName} label={a.label} checked={isChecked(a.packageName)} disabled={disabled} onPress={() => toggle(a.packageName)} />
      ))}
    </View>
  );
}
