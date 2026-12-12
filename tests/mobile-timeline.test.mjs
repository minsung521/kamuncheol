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

test('mobile timing: documented overrides, 15.02 s to final landing, first row inside 3 s', () => {
  const changed = Object.keys(TIMING).filter(k => JSON.stringify(TIMING[k]) !== JSON.stringify(MOBILE_TIMING[k]));
  assert.deepEqual(changed.sort(), ['analysis','cardMove','faultStages','finalWait','hanRise','reactionAfterRow','reactionEnter','reactionHold']);
  const t = createTimeline(MOBILE_TIMING);
  assert.equal(t.endTime, 15020);
  // First new fault row is fully visible before 3 s.
  const firstRow = [...Array(3000).keys()].find(ms => t.frameAt(ms).screen === '03-1' && t.frameAt(ms).rowOpacity === 1);
  assert.ok(firstRow < 3000, `first row at ${firstRow}ms`);
  // The reaction (enter + hold + exit) still fits inside its stage.
  const T = MOBILE_TIMING, reactionEnd = T.scroll + T.highlightAfterScroll + T.rowAfterHighlight + T.reactionAfterRow + T.reactionEnter + T.reactionHold + T.reactionExit;
  assert.ok(reactionEnd <= Math.min(...T.faultStages), `reaction ends at ${reactionEnd}ms`);
  assert.equal(t.frameAt(t.endTime).finished, true);
  const order = ['02','03-1','03-2','03-3','03-4','03-5','03-6'].map(s => t.SCREEN_TIMES[s]);
  assert.deepEqual([...order].sort((a,b)=>a-b), order);
  for (const s of Object.keys(t.SCREEN_TIMES)) assert.equal(t.frameAt(t.SCREEN_TIMES[s]).screen, s);
});
