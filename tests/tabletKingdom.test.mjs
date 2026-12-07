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

import {getPublicPageId,getInternalPageId,normalizePublicPageUrl} from '../src/lib/tabletKingdom.js';
import {readFileSync} from 'node:fs';
test('all eight neutral page aliases round trip without changing persistence identifiers',()=>{
 for(const item of TABLET_KINGDOM_LESSONS){
   const alias=item.lessonId.replace('CK_','CK-')+'_1';
   assert.equal(getPublicPageId('CK',item.lessonId,item.pageId),alias);
   assert.equal(getPublicPageId('CK',item.lessonId,alias),alias);
   assert.equal(getInternalPageId('CK',item.lessonId,alias),item.pageId);
   assert.equal(getInternalPageId('CK',item.lessonId,item.pageId),item.pageId);
   assert.equal(getTabletKingdomLesson('CK',item.lessonId,getInternalPageId('CK',item.lessonId,alias)),item);
   const params=new URLSearchParams({course:'CK',lesson:item.lessonId,page:item.pageId,sourceTab:'classes'});
   assert.equal(normalizePublicPageUrl(params),true);
   assert.equal(params.get('page'),alias);assert.equal(params.get('sourceTab'),'classes');
   assert.equal(normalizePublicPageUrl(params),false);
 }
});
test('ordinary lessons, dashboard and mismatched aliases remain unchanged',()=>{
 assert.equal(getInternalPageId('CK','CK_M3L1','CK-M3L1_1'),'CK-M3L1_1');
 assert.equal(getInternalPageId('CK','CK_M1L2','CK-M1L1_1'),'CK-M1L1_1');
 assert.equal(getPublicPageId('PTSY1','CK_M1L1','CK_M1L1_TABLET_KINGDOM'),'CK_M1L1_TABLET_KINGDOM');
 const params=new URLSearchParams({course:'CK',lesson:'CK_M1L1'});
 assert.equal(normalizePublicPageUrl(params),false);assert.equal(params.has('page'),false);
});
test('all 32 lesson indexes expose only neutral numeric CK page URLs',()=>{
 const root=new URL('../public/courses/CK/',import.meta.url);
 const course=JSON.parse(readFileSync(new URL('index.json',root),'utf8'));
 assert.equal(course.lessons.length,32);
 let count=0;
 for(const lesson of course.lessons){
  const index=JSON.parse(readFileSync(new URL(lesson.id+'/index.json',root),'utf8'));
  for(const page of index.pages){
   const params=new URL(page.href,'https://example.invalid').searchParams;
   assert.equal(params.get('course'),'CK');
   assert.equal(params.get('lesson'),lesson.id);
   assert.match(params.get('page'),/^CK-M\d+L\d+(?:_\d+)?$/);
   assert.equal(getInternalPageId('CK',lesson.id,params.get('page')),page.id);
   count++;
  }
 }
 assert.equal(count,32);
});
