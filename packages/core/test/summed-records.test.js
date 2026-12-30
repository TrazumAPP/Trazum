import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BUNDLED_CATALOGUE, profileUsage, recordCounting } from '../dist/index.js';

const line = (more, model = 'claude-opus-5-5') =>
  JSON.stringify({ ts: '2026-11-02T00:00:00Z', model, usage: { input_tokens: 1000, output_tokens: 100 }, ...more });
const profile = (lines, options = {}) => profileUsage(lines.join('\n'), { catalogue: BUNDLED_CATALOGUE, ...options });

describe('a record that sums requests is counted as one (#961)', () => {
  it('counts a sum with its count and a sum without, priced or not, and no single call', () => {
    const report = profile([line({ requests: null }), line({ requests: 12 }), line({ requests: null }, 'no-such-model'), line({ requests: 1 }), line({})]);
    assert.equal(report.summedRecords, 3);
    assert.equal(recordCounting(report), 'mixed');
  });

  it('is absent from a log of single calls, whose profile is the document it was', () => {
    const report = profile([line({}), line({ requests: 1 }), line({ requests: 'many' })]);
    assert.equal('summedRecords' in report, false);
    assert.equal(recordCounting(report), 'calls');
  });

  it('counts only what the window and the label kept', () => {
    const lines = [line({ requests: null, label: 'a' }), line({ requests: null, label: 'b' }), line({ requests: null, ts: '2026-10-01T00:00:00Z', label: 'a' })];
    assert.equal(profile(lines, { sinceMs: Date.UTC(2026, 10, 1) }).summedRecords, 2);
    assert.equal(profile(lines, { label: 'a' }).summedRecords, 2);
  });

  it('reads several reports as one count: rows only where every record of each is a row', () => {
    const rows = profile([line({ requests: null })]);
    const calls = profile([line({})]);
    const none = profile([]);
    assert.equal(recordCounting(rows), 'rows');
    assert.equal(recordCounting(rows, none), 'rows');
    assert.equal(recordCounting(rows, calls), 'mixed');
    assert.equal(recordCounting(none), 'calls');
  });
});
