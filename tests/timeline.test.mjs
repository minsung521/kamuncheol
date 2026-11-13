import test from 'node:test';
import assert from 'node:assert/strict';
import { TIMING as T } from '../public/config.js';
import { frameAt, faultStart, revealStart, finaleStart, endTime } from '../public/timeline.js';

test('phase order and reaction exit finish before the next fault',()=>{
  assert.equal(frameAt(0).screen,'02');
  for(let i=0;i<4;i++){
    const start=faultStart(i);
    assert.equal(frameAt(start).screen,`03-${i+1}`);
    assert.equal(frameAt(start).rowCount,i);
    assert.equal(frameAt(start+T.scroll-1).highlight,false);
    assert.equal(frameAt(start+T.scroll).highlight,true);
    assert.ok(frameAt(start+T.faultStages[i]-1).reactionOpacity<.01);
    assert.equal(frameAt(start+1000).rowCount,i+1);
  }
  assert.equal(frameAt(revealStart).screen,'03-5');
  assert.equal(frameAt(finaleStart).screen,'03-6');
  assert.equal(frameAt(endTime).finished,true);
});
test('opacity and scroll stay bounded throughout the full animation',()=>{
  for(let t=0;t<endTime+100;t+=17){
    const f=frameAt(t);
    for(const name of ['progress','scroll','rowOpacity','reactionOpacity','stamp','dim','han','card','bubble'])
      if(f[name]!==undefined)assert.ok(f[name]>=0&&f[name]<=1,`${name} out of range at ${t}`);
  }
});
