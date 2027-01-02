import { validateEvent } from '../server/src/validators/cookingEventValidator.js';

export function distribution(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  const n = sorted.length;
  return {
    n, missing: values.length - n,
    median: n ? (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2 : null,
    p95: n ? sorted[Math.ceil(n * 0.95) - 1] : null,
  };
}

export function summarize(lines) {
  const latency = new Map();
  const counts = new Map();
  const costs = [];
  const durations = [];
  let ignored = 0;
  const increment = key => counts.set(key, (counts.get(key) ?? 0) + 1);
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const { timestamp, rules, cost, ...row } = JSON.parse(line);
      if (rules !== 'local-1' || !Number.isSafeInteger(timestamp)) throw Error();
      const { event, channel, result, category, durationMs } = row;
      if (event === 'assistant_turn') {
        if (!['step', 'timer', 'ingredient', 'negation', 'quantity', 'other'].includes(category)
          || !['text', 'voice'].includes(channel)
          || !['recipe', 'command', 'clarification', 'suggestion', 'error'].includes(result)
          || !Number.isSafeInteger(durationMs) || durationMs < 0) throw Error();
        increment([event, channel, category, result].join('/'));
        continue;
      }
      const checked = validateEvent(row);
      if (event === 'turn_latency') {
        const key = [channel, result, checked.network].join('/');
        if (!latency.has(key)) latency.set(key, []);
        latency.get(key).push(durationMs);
      } else {
        if (event === 'cook_end') {
          if (cost !== 0 && cost !== null) throw Error();
          costs.push(cost);
          durations.push(durationMs);
        }
        increment([event, checked.action, result, checked.reason].filter(Boolean).join('/'));
      }
    } catch {
      // Never echo untrusted log lines or identifiers.
      ignored++;
    }
  }
  return {
    latencyMs: Object.fromEntries([...latency].map(([key, values]) => [key, distribution(values)])),
    sessionMs: distribution(durations), sessionCost: distribution(costs), counts: Object.fromEntries(counts), ignored,
  };
}

const ratio = (passed, total) => ({ passed, total, percent: total ? Math.round(10000 * passed / total) / 100 : null });

// Fixed, anonymous observer columns. Empty rows mean untested, never a successful run.
export function grade(csv) {
  const [header, ...lines] = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  if (header !== 'kind,id,group,correct,unwanted,corrections,completed,helped') throw Error('Invalid observer header');
  const groups = new Map();
  const ids = new Set();
  const participants = [];
  let unwanted = 0;
  let corrections = 0;
  let untested = 0;
  let commands = 0;
  let correct = 0;
  for (const [index, line] of lines.entries()) {
    const fields = line.split(',');
    const [kind, id, group, hit, unexpected, retries, done, helped] = fields;
    const invalid = () => { throw Error('Invalid or duplicate observer row ' + (index + 2)); };
    if (fields.length !== 8 || !/^[A-Z]{1,3}-\d{2,3}$/.test(id) || ids.has(id)) invalid();
    ids.add(id);
    if (fields.slice(3).every(value => value === '')) { untested++; continue; }
    if (!/^\d{1,3}$/.test(unexpected) || !/^\d{1,3}$/.test(retries)) invalid();
    unwanted += Number(unexpected);
    corrections += Number(retries);
    if (kind === 'participant') {
      if (group !== 'session' || hit || !/^[01]$/.test(done) || !/^[01]$/.test(helped)) invalid();
      participants.push(done === '1' && helped === '0');
    } else {
      if (done || helped || !/^[01]$/.test(hit)) invalid();
      if (kind === 'command' && ['action', 'negative', 'question'].includes(group)) {
        commands++;
        correct += Number(hit);
      } else if (!(kind === 'case' && ['quantity', 'safety', 'workflow'].includes(group))) invalid();
      const bucket = groups.get(group) ?? [];
      bucket.push(Number(hit));
      groups.set(group, bucket);
    }
  }
  const first = participants.slice(0, 10);
  return {
    commandAccuracy: ratio(correct, commands),
    byGroup: Object.fromEntries([...groups].map(([group, values]) => [group, ratio(values.filter(Boolean).length, values.length)])),
    independent: ratio(first.filter(Boolean).length, first.length),
    unwantedActions: ids.size > untested ? unwanted : null,
    corrections: ids.size > untested ? corrections : null, untested,
  };
}
