import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  BUNDLED_CATALOGUE,
  MODELS,
  cheapestOfCapabilityIn,
  effectivePricing,
  multipliersFor,
  profileUsage,
} from '../dist/index.js';

/**
 * The rows added and corrected by the December 2026 price review. Every figure
 * below is copied from the provider's page, not from the catalogue.
 */
const ON = new Date('2026-12-30T12:00:00Z');
const close = (actual, expected, what) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${what}: ${actual}, the page says ${expected}`);

describe('the models read as unpriced before 2026-12-30', () => {
  // id: [input, cached input, output, batch input, batch output, context window]
  const PUBLISHED = {
    // platform.claude.com/docs/en/about-claude/pricing, read 2026-12-30.
    'claude-opus-5-6': [4, 0.2, 20, 2, 10, 1_000_000],
    'claude-sonnet-5-6': [2, 0.1, 10, 1, 5, 1_000_000],
    // aistudio.google.com/docs/pricing, read 2026-12-30.
    'gemini-4-neon': [3, 0.15, 15, 1.5, 7.5, 1_048_576],
    'gemini-helium': [1.5, 0.075, 7.5, 0.75, 3.75, 1_048_576],
    // docs.mistral.ai/inference/pricing.md, read 2026-12-29; batch is "half price".
    'mistral-large-4': [0.7, 0.07, 2.1, 0.35, 1.05, 1_000_000],
    'mistral-5-flash': [0.21, 0.025, 0.6, 0.105, 0.3, 1_000_000],
    'mistral-5-nano': [0.105, 0.0125, 0.3, 0.0525, 0.15, 1_000_000],
  };

  for (const [id, [input, cached, output, batchInput, batchOutput, window]] of Object.entries(PUBLISHED)) {
    it(`${id} charges what its page prints`, () => {
      const model = BUNDLED_CATALOGUE.byId.get(id);
      assert.ok(model, `${id} is not in the catalogue`);
      const rates = effectivePricing(model, ON);
      close(rates.inputPerMTok, input, 'input');
      close(rates.outputPerMTok, output, 'output');
      close(rates.inputPerMTok * multipliersFor(model, ON).cacheRead, cached, 'cached input');
      const batch = effectivePricing(model, ON, { batch: true });
      close(batch.inputPerMTok, batchInput, 'batch input');
      close(batch.outputPerMTok, batchOutput, 'batch output');
      assert.equal(model.contextWindow, window);
    });
  }

  it('prices a log line that names Opus 5.6, at the figure worked out by hand', () => {
    const line = {
      model: 'claude-opus-5-6',
      ts: '2026-12-29T10:00:00Z',
      usage: {
        input_tokens: 100_000,
        output_tokens: 10_000,
        cache_read_input_tokens: 1_000_000,
        cache_creation: { ephemeral_5m_input_tokens: 200_000, ephemeral_1h_input_tokens: 50_000 },
      },
    };
    const report = profileUsage(JSON.stringify(line), { catalogue: BUNDLED_CATALOGUE, on: ON });
    // 0.1M at $4, 0.01M at $20, 1M read at $0.20, 0.2M written at $5, 0.05M at $8.
    close(report.total.totalUsd, 0.4 + 0.2 + 0.2 + 1 + 0.4, 'one Opus 5.6 call');
  });
});

describe('what a provider has deprecated is priced and never offered', () => {
  it('stops offering Opus 4.5, Mistral Large 3 and Medium 3.5', () => {
    for (const id of ['claude-opus-4-5', 'mistral-large-2512', 'mistral-medium-2604']) {
      const model = BUNDLED_CATALOGUE.byId.get(id);
      assert.equal(model.recommendable, false, id);
      assert.ok(effectivePricing(model, ON).inputPerMTok > 0, `${id} lost its price`);
    }
    assert.equal(cheapestOfCapabilityIn(BUNDLED_CATALOGUE, 'large', ON, 'mistral').id, 'mistral-large-4');
  });

  it('reads mistral-large-latest as Large 4, which is where Mistral points it', () => {
    assert.equal(BUNDLED_CATALOGUE.byId.get('mistral-large-latest').id, 'mistral-large-4');
    assert.equal(MODELS.find((model) => model.id === 'mistral-large-2512').aliases, undefined);
  });
});
