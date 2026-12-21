import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { distribution, summarize, grade } from '../../scripts/cooking-metrics.mjs';

test('timing uses nearest rank p95, reports missing values and separates networks', () => {
  assert.deepEqual(distribution([]), { n: 0, missing: 0, median: null, p95: null });
  const values = Array.from({ length: 20 }, (_, i) => i + 1);
  assert.deepEqual(distribution([...values, null]), { n: 20, missing: 1, median: 10.5, p95: 19 });
  const line = (network, durationMs) => JSON.stringify({ rules: 'local-1', timestamp: 23, event: 'turn_latency',
    channel: 'voice', result: 'speech', durationMs, network });
  const report = summarize([line('wifi', 30), line('wifi', null), line('cellular', 999), line('private-marker', 1), 'invalid']);
  assert.equal(report.latencyMs['voice/speech/wifi'].missing, 1);
  assert.equal(report.latencyMs['voice/speech/wifi'].p95, 30);
  assert.equal(report.latencyMs['voice/speech/cellular'].p95, 999);
  assert.equal(report.ignored, 2);
  assert.doesNotMatch(JSON.stringify(report), /private-marker/);
});

test('observer scores require actual records and separate manual help from completion', () => {
  const template = readFileSync(new URL('../../docs/BEP_OI_OBSERVER.csv', import.meta.url), 'utf8');
  const empty = grade(template);
  assert.equal(empty.untested, 146);
  assert.equal(empty.independent.percent, null);
  assert.equal(empty.commandAccuracy.percent, null);
  const header = template.split(/\r?\n/)[0];
  const input = [header, 'command,Q-001,negative,0,1,2,,', 'case,TC-05,quantity,1,0,0,,',
    'participant,P-01,session,,0,0,1,0', 'participant,P-02,session,,0,1,1,1'].join('\n');
  const result = grade(input);
  assert.equal(result.independent.percent, 50);
  assert.equal(result.commandAccuracy.percent, 0);
  assert.equal(result.byGroup.quantity.percent, 100);
  assert.equal(result.corrections, 3);
  assert.equal(result.unwantedActions, 1);
  assert.throws(() => grade(input + '\nparticipant,P-01,session,,0,0,1,0'));
});
