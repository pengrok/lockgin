import { getEngine } from '../engine';
import { OnboardingScreen } from '../screens/OnboardingScreen';

export default function Onboarding() {
  return <OnboardingScreen engine={getEngine()} />;
}
