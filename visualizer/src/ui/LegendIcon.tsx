import type { ReactNode } from 'react';
import type { FormId } from '../timeline/forms';

// Small flat drawings of each form, on a 24-unit grid. Colours come from the palette through the style sheet.
const AGENT = 'var(--c-agent)';
const RESULT = 'var(--c-result)';
const ERROR = 'var(--c-error)';
const QUIET = 'var(--c-memoryRim)';
const line = { fill: 'none', strokeWidth: 2, strokeLinecap: 'round' as const };

const ICONS: Record<FormId, ReactNode> = {
  skill: (
    <>
      <rect x="5" y="4" width="14" height="16" rx="2" fill="var(--c-harness)" />
      <path d="M8 4v7l2-1.5L12 11V4" fill="var(--c-background)" />
    </>
  ),
  loop: (
    <>
      <circle cx="12" cy="12" r="8.5" {...line} strokeWidth={1.2} stroke="var(--c-harness)" strokeDasharray="2 2.5" />
      <circle cx="12" cy="12" r="4" fill={AGENT} />
      <circle cx="18" cy="6" r="2.4" fill="var(--c-white)" />
    </>
  ),
  access: (
    <>
      <circle cx="12" cy="12" r="9" fill="var(--c-harness)" fillOpacity="0.25" />
      <path d="M12 6l5 6-5 6-5-6z" fill="var(--c-white)" />
    </>
  ),
  gate: (
    <>
      <ellipse cx="12" cy="10" rx="9.5" ry="4.5" {...line} strokeWidth={1.3} stroke="var(--c-harness)" />
      <ellipse cx="12" cy="14" rx="9.5" ry="4.5" {...line} strokeWidth={1.3} stroke="var(--c-harness)" />
      <path d="M8.5 18.2a9.5 4.5 0 0 0 7 0" {...line} strokeWidth={3} stroke="var(--c-white)" />
    </>
  ),
  asked: (
    <>
      <circle cx="12" cy="12" r="9" fill="var(--c-warn)" />
      <path d="M9 9.8a3 3 0 1 1 3 3v1.7M12 17.3v.3" {...line} stroke="var(--c-background)" />
    </>
  ),
  refused: (
    <>
      <circle cx="12" cy="12" r="9" fill={ERROR} />
      <rect x="6.5" y="10.3" width="11" height="3.4" fill="var(--c-background)" />
    </>
  ),
  harness: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="3.5" {...line} fill="var(--c-harness)" fillOpacity="0.12" strokeWidth={1.5} stroke="var(--c-harness)" />
      <circle cx="12" cy="12" r="3.5" fill={AGENT} />
    </>
  ),
  agent: <circle cx="12" cy="12" r="7" fill={AGENT} />,
  working: (
    <>
      <circle cx="12" cy="12" r="8" fill={AGENT} opacity="0.45" />
      <path d="M7 12a5 5 0 0 1 8-4" {...line} stroke="var(--c-white)" />
    </>
  ),
  waiting: (
    <>
      <circle cx="12" cy="12" r="5" fill={AGENT} />
      <circle cx="12" cy="12" r="9.5" {...line} strokeWidth={1} stroke={AGENT} />
    </>
  ),
  done: <path d="M5 12.5l5 5 9-11" {...line} strokeWidth={3} stroke={RESULT} />,
  error: (
    <>
      <path d="M12 3 2.5 20h19z" fill={ERROR} />
      <path d="M12 9v5.5M12 17v.5" {...line} stroke="var(--c-background)" />
    </>
  ),
  context: (
    <>
      <circle cx="12" cy="12" r="8.5" {...line} strokeWidth={1.5} stroke="var(--c-ringTrack)" />
      <path d="M12 3.5a8.5 8.5 0 0 1 0 17" {...line} strokeWidth={3} stroke={AGENT} />
    </>
  ),
  compaction: (
    <>
      <circle cx="12" cy="12" r="6" {...line} strokeWidth={1.5} stroke="var(--c-ringTrack)" />
      <path d="M12 6a6 6 0 0 1 4.24 1.76" {...line} strokeWidth={3} stroke={AGENT} />
      <path d="M1.5 12h3.5M22.5 12h-3.5M12 1.5v3.5M12 22.5v-3.5" {...line} strokeWidth={1.5} stroke={AGENT} />
    </>
  ),
  delegation: (
    <>
      <path d="M6 7l12 10" {...line} strokeWidth={1.5} stroke={AGENT} />
      <circle cx="6" cy="7" r="4" fill={AGENT} />
      <circle cx="18" cy="17" r="2.8" fill={AGENT} />
    </>
  ),
  brief: (
    <>
      <path d="M6 3h8l4 4v14H6z" fill="var(--c-brief)" />
      <path d="M9 11h6M9 14h6M9 17h6" {...line} strokeWidth={1.5} stroke="var(--c-memory)" />
    </>
  ),
  result: <rect x="6" y="6" width="12" height="12" rx="1.5" fill={RESULT} transform="rotate(12 12 12)" />,
  summarising: (
    <>
      <rect x="2" y="6" width="11" height="11" rx="1.5" fill={RESULT} opacity="0.5" />
      <rect x="16" y="9.5" width="5" height="5" rx="1" fill={RESULT} />
    </>
  ),
  message: (
    <>
      <path d="M3 18Q12 2 21 18" {...line} strokeWidth={1.5} strokeDasharray="3 2.5" stroke="var(--c-peer)" />
      <circle cx="12" cy="10" r="3.5" fill="var(--c-peer)" />
    </>
  ),
  handoff: (
    <>
      <ellipse cx="12" cy="12" rx="9" ry="4.5" {...line} stroke="var(--c-baton)" />
      <circle cx="12" cy="12" r="3" fill={AGENT} />
    </>
  ),
  tool: (
    <>
      <path d="M3 18l9-6" {...line} strokeWidth={1.5} stroke="var(--c-toolBeam)" />
      <path d="M17 5l4 5-4 5-4-5z" fill="var(--c-tool)" />
    </>
  ),
  memory: (
    <>
      <ellipse cx="12" cy="13" rx="10" ry="5" fill="var(--c-memory)" stroke={QUIET} strokeWidth="1.5" />
      <ellipse cx="12" cy="13" rx="5" ry="2.3" {...line} strokeWidth={1} stroke={QUIET} />
    </>
  ),
  conflict: <path d="M12 2l2.4 5.6 5.9-1.9-2.6 5.6 4.3 4.4-6.1.5.2 6.1-4.1-4.6-4.1 4.6.2-6.1-6.1-.5 4.3-4.4-2.6-5.6 5.9 1.9z" fill={ERROR} />,
  failure: (
    <>
      <path d="M4 6l5 1-3 4z" fill={ERROR} />
      <path d="M14 4l5 3-5 2z" fill={RESULT} />
      <path d="M9 13l5 1-3 5z" fill={ERROR} />
      <path d="M17 14l3 4-5 1z" fill={RESULT} />
    </>
  ),
  retry: (
    <>
      <path d="M12 5a7 7 0 1 1-6.6 4.7" {...line} strokeWidth={2.6} stroke="var(--c-brief)" />
      <path d="M12 1.2 7.4 5l4.6 3.8z" fill="var(--c-brief)" />
    </>
  ),
  cost: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" {...line} strokeWidth={1.5} stroke={QUIET} />
      <path d="M6.5 15.5h6" {...line} strokeWidth={2.5} stroke={AGENT} />
      <path d="M6.5 10.5h3" {...line} strokeWidth={2.5} stroke="var(--c-text)" />
    </>
  ),
};

export function LegendIcon({ form }: { form: FormId }) {
  return (
    <svg className="legend-icon" viewBox="0 0 24 24" aria-hidden="true">
      {ICONS[form]}
    </svg>
  );
}
