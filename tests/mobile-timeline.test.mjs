import test from 'node:test';
import assert from 'node:assert/strict';
import { TIMING } from '../public/config.js';
import { MOBILE_TIMING } from '../public/mobile/config.js';
import { createTimeline } from '../public/mobile/timeline.js';
import * as mac from '../public/timeline.js';

test('factory reproduces the Mac timeline exactly with Mac TIMING', () => {
  const t = createTimeline(TIMING);
  assert.equal(t.endTime, mac.endTime);
  assert.deepEqual(t.SCREEN_TIMES, mac.SCREEN_TIMES);
  for (let ms = 0; ms <= mac.endTime + 500; ms += 37) assert.deepEqual(t.frameAt(ms), mac.frameAt(ms));
});

test('mobile timing: only analysis shortened, ~11.5 s to final landing, hook inside 3 s', () => {
  const changed = Object.keys(TIMING).filter(k => JSON.stringify(TIMING[k]) !== JSON.stringify(MOBILE_TIMING[k]));
  assert.deepEqual(changed, ['analysis']);
  assert.equal(MOBILE_TIMING.analysis, 1000);
  const t = createTimeline(MOBILE_TIMING);
  assert.equal(t.endTime, 11520);
  // First fault row is fully in and first reaction is visible well before 3 s.
  const firstReaction = [...Array(3000).keys()].find(ms => (t.frameAt(ms).reactionOpacity ?? 0) > 0.5);
  assert.ok(firstReaction < 3000, `first reaction at ${firstReaction}ms`);
  assert.equal(t.frameAt(1500).screen, '03-1');
  assert.equal(t.frameAt(t.endTime).finished, true);
  const order = ['02','03-1','03-2','03-3','03-4','03-5','03-6'].map(s => t.SCREEN_TIMES[s]);
  assert.deepEqual([...order].sort((a,b)=>a-b), order);
  for (const s of Object.keys(t.SCREEN_TIMES)) assert.equal(t.frameAt(t.SCREEN_TIMES[s]).screen, s);
});
