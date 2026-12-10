import { readFileSync } from 'fs';
import { join } from 'path';

// 앱(모듈)과 확장 기능은 따로 컴파일되므로 같은 Swift 파일을 복사해 둔다. 두 사본이 어긋나면 잠금 판단이 달라진다.
const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

describe('shared Swift files', () => {
  it.each(['LockRules.swift', 'ShieldStore.swift'])('%s is identical in the module and the monitor extension', name => {
    expect(read(`targets/monitor/${name}`)).toBe(read(`modules/lockgin-native/ios/${name}`));
  });
});
