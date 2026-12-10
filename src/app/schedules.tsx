import { SchedulesScreen } from '../screens/SchedulesScreen';
import { lockStore } from '../state/store';

export default function Schedules() {
  return <SchedulesScreen store={lockStore} />;
}
