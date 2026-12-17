import { useEffect, useState } from 'react';
import { wantsReducedMotion } from '../timeline/reducedMotion';

const QUERY = '(prefers-reduced-motion: reduce)';

/** True when the learner's system asks for less movement. Follows the setting if it changes while the page is open. */
export function useReducedMotion(): boolean {
  const [system, setSystem] = useState(() => window.matchMedia(QUERY).matches);
  useEffect(() => {
    const media = window.matchMedia(QUERY);
    const changed = () => setSystem(media.matches);
    media.addEventListener('change', changed);
    return () => media.removeEventListener('change', changed);
  }, []);
  return wantsReducedMotion(window.location.search, system);
}
