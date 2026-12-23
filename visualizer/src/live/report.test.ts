import { describe, expect, it } from 'vitest';
import { RECORDED_SESSIONS } from './recordedSession';
import { reportFrom, span } from './report';

const body = {
  seconds: 76,
  calls: 2,
  problems: [['WebFetch failed: status 404', 1]],
  tools: [
    { name: 'Bash', calls: 1, failed: 0, denied: 0, typical: 850, slowest: 850 },
    { name: 'WebFetch', calls: 1, failed: 1, denied: 0, typical: 12300, slowest: 12300 },
    { name: 'Agent', calls: 1, failed: 0, denied: 0, typical: null, slowest: null },
  ],
  agents: [{ name: 'main', calls: 2, problems: 1, busy: 75 }],
};

describe('reportFrom', () => {
  it('reads what the lab kit measured', () => {
    const report = reportFrom(body)!;
    expect(report.problems).toEqual([{ text: 'WebFetch failed: status 404', count: 1 }]);
    expect(report.tools.map((t) => t.slowest)).toEqual([850, 12300, null]);
    expect(report.agents[0].busy).toBe(75);
  });

  it('refuses anything else, such as an older lab kit saying there is nothing here', () => {
    for (const odd of [null, 'no', { problem: 'There is nothing at this address.' }, { ...body, tools: [{ name: 'Bash' }] }, { ...body, agents: 3 }, { ...body, problems: [['x']] }]) {
      expect(reportFrom(odd)).toBeNull();
    }
  });

  it('has a report for each session built into the page', () => {
    for (const session of RECORDED_SESSIONS) {
      expect(session.report.agents.map((a) => a.name)).toContain('main');
      expect(session.report.tools.some((t) => t.slowest !== null)).toBe(true);
    }
  });
});

describe('span', () => {
  it('says a length of time the way swarm report does', () => {
    expect([null, 0, 0.005, 0.85, 12.34, 59.96, 75, 7500, 0.0085, 0.125, 12.25, 76.5].map(span)).toEqual(['-', '0 s', '5 ms', '0.85 s', '12.3 s', '1 min 0 s', '1 min 15 s', '2 h 5 min', '9 ms', '0.13 s', '12.3 s', '1 min 17 s']);
  });
});
