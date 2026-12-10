import { getEngine } from '../engine';
import { TargetsScreen } from '../screens/TargetsScreen';
import { lockStore } from '../state/store';

export default function Targets() {
  return <TargetsScreen store={lockStore} engine={getEngine()} />;
}
