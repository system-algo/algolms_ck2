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

import {checkpointKey,loadCheckpoint,saveCheckpoint,clearCheckpoint,nextResumeRound} from '../src/lib/tabletKingdom.js';
const storage=()=>{const data=new Map();return {getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};};
test('resume same account, phase and tab only',()=>{
 const s=storage(),state={runId:'r1',rounds:[{round:1,stars:2}],finished:false,attemptSaved:false};
 assert.equal(saveCheckpoint(s,'A@algo.edu.vn',1,state),true);
 assert.equal(nextResumeRound(loadCheckpoint(s,'a@algo.edu.vn',1)),2);
 assert.equal(loadCheckpoint(s,'b@algo.edu.vn',1),null);
 assert.equal(loadCheckpoint(s,'a@algo.edu.vn',2),null);
 assert.equal(loadCheckpoint(storage(),'a@algo.edu.vn',1),null);
 assert.equal(saveCheckpoint(s,'',1,state),false);
});
test('finished checkpoint survives retry and clears only after confirmation',()=>{
 const s=storage(),email='a@algo.edu.vn',state={runId:'r',rounds:[{round:1,stars:1}],finished:true,attemptSaved:true};
 saveCheckpoint(s,email,1,state);assert.deepEqual(loadCheckpoint(s,email,1),state);
 clearCheckpoint(s,email,1);assert.equal(loadCheckpoint(s,email,1),null);
});
test('malformed or skipped checkpoints are rejected',()=>{
 const s=storage(),email='a@algo.edu.vn';
 for(const rounds of [[{round:2,stars:1}],[{round:1,stars:0}]]) {
   s.setItem(checkpointKey(email,1),JSON.stringify({runId:'r',rounds,finished:true}));
   assert.equal(loadCheckpoint(s,email,1),null);
 }
});
