import test from 'node:test';
import assert from 'node:assert/strict';
import { TABLET_KINGDOM_ORIGIN, TABLET_KINGDOM_LESSONS, getTabletKingdomLesson, acceptRoundMessage } from '../src/lib/tabletKingdom.js';
const frame={};
const evt=(round,phaseComplete=false,overrides={})=>({source:frame,origin:TABLET_KINGDOM_ORIGIN,data:{type:'tablet-kingdom:complete',phase:1,round,phaseComplete,mastery:{stars:1,roundKey:'r'+round},...overrides}});
test('eight phases and unique route IDs',()=>{
  assert.equal(TABLET_KINGDOM_LESSONS.length,8);
  for(const [i,item] of TABLET_KINGDOM_LESSONS.entries()){
    assert.equal(item.phase,i+1);assert.equal(getTabletKingdomLesson('CK',item.lessonId,item.pageId),item);
    assert.equal(getTabletKingdomLesson('CK2',item.lessonId,item.pageId),null);
  }
  assert.equal(new Set(TABLET_KINGDOM_LESSONS.map(x=>x.pageId)).size,8);
});
test('reject wrong origin, source, phase and skipped rounds',()=>{
  for(const e of [{...evt(1),origin:'https://example.com'},{...evt(1),source:{}},evt(1,false,{phase:2}),evt(3,true)]) assert.equal(acceptRoundMessage(e,frame,1,new Map()),null);
});
test('completion requires sequential round messages; replay does not inflate count',()=>{
  let r=acceptRoundMessage(evt(1),frame,1,new Map());assert.equal(r.complete,false);
  r=acceptRoundMessage(evt(1),frame,1,r.rounds);assert.equal(r.rounds.size,1);
  r=acceptRoundMessage(evt(2),frame,1,r.rounds);assert.equal(r.complete,false);
  r=acceptRoundMessage(evt(3,true),frame,1,r.rounds);assert.equal(r.complete,true);
});
