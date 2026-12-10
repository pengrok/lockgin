import { getEngine } from '../engine';
import { HomeScreen } from '../screens/HomeScreen';
import { lockStore } from '../state/store';

export default function Index() {
  return <HomeScreen store={lockStore} engine={getEngine()} />;
}
