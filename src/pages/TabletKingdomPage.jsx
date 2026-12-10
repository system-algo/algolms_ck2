import { useEffect, useRef, useState } from 'react';
import TopNavigation from '../components/TopNavigation.jsx';
import './tablet-kingdom.css';
import { resolveCkCourseCode } from '../lib/ckEnrollment.js';
import { buildAuthenticatedActivityAttempt } from '../lib/ck2BackendAttempt.js';
import { TABLET_KINGDOM_ORIGIN, acceptRoundMessage, loadCheckpoint, saveCheckpoint, clearCheckpoint, nextResumeRound } from '../lib/tabletKingdom.js';

const read = key => sessionStorage.getItem(key) || localStorage.getItem(key) || '';
const isCompleted = row => row?.is_completed === true || ['completed','correct','passed','done'].includes(String(row?.status || '').toLowerCase());
const backend = () => String(read('lms_backend_url') || import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/,'');
const emailNow = () => read('lms_student_email').trim().toLowerCase();
const newRun = () => ({runId:crypto.randomUUID(),rounds:[],finished:false,attemptSaved:false});

export default function TabletKingdomPage({lesson, role, onBackToCourse}) {
  const {phase,lessonId,pageId,taskId,title}=lesson;
  const preview=role!=='student';
  const frame=useRef(null);
  const identity=useRef(emailNow());
  const classroom=useRef(read('lms_course_id'));
  const progressCourse=useRef(null);
  const checkpointIdentity=()=>progressCourse.current==='CK' ? identity.current+'|CK' : identity.current;
  const checkpoint=useRef(null);
  const saving=useRef(false);
  const doneRef=useRef(false);
  const mounted=useRef(true);
  const [done,setDone]=useState(false);
  const [status,setStatus]=useState(preview?'Teacher preview — progress is not recorded.':'Checking lesson progress…');
  const [canRetry,setCanRetry]=useState(false);
  const [startRound,setStartRound]=useState(preview?1:null);
  const [retryLoad,setRetryLoad]=useState(0);

  function auth(answer={}) {
    const email=emailNow();
    if (!email || email!==identity.current || read('lms_course_id')!==classroom.current) throw Error('Student session changed');
    if (!progressCourse.current) throw Error('Coding Knight enrollment has not been verified.');
    if (!backend()) throw Error('LMS backend URL is not configured');
    const request=buildAuthenticatedActivityAttempt({studentEmail:email,accessToken:read('lms_access_token'),
      courseId:progressCourse.current,lessonId,pageId,taskId,activityType:'tablet-kingdom',answer});
    // Keep the verified enrollment namespace, not the asset-route alias.
    request.payload.courseId=progressCourse.current;
    return request;
  }
  function query(payload) {
    return new URLSearchParams({sessionId:payload.sessionId,userId:payload.userId,courseId:payload.courseId,lessonId,pageId,taskId});
  }
  function remember(data) {
    checkpoint.current=data;
    if(!preview && emailNow()===identity.current) saveCheckpoint(sessionStorage,checkpointIdentity(),phase,data);
  }
  function confirmDone() {
    if (emailNow()!==identity.current) return;
    doneRef.current=true;
    clearCheckpoint(sessionStorage,checkpointIdentity(),phase);
    if(mounted.current){setDone(true);setCanRetry(false);setStatus('Completed — you can replay the game.');}
  }

  useEffect(()=>{
    mounted.current=true;
    let cancelled=false;
    if(preview) return()=>{mounted.current=false;};
    async function hydrate(){
      try {
        const code=await resolveCkCourseCode({supabaseUrl:read('lms_supabase_url'),supabaseKey:read('lms_supabase_key'),accessToken:read('lms_access_token'),email:identity.current,classroomRef:classroom.current});
        if(cancelled || emailNow()!==identity.current || read('lms_course_id')!==classroom.current)return;
        progressCourse.current=code;
        const {headers,payload}=auth();
        const response=await fetch(backend()+'/api/progress/page?'+query(payload),{headers,cache:'no-store'});
        if(!response.ok) throw Error('Progress lookup failed (HTTP '+response.status+').');
        const data=await response.json();
        if(data?.ok!==true || !Array.isArray(data.progress))throw Error('Invalid progress response');
        if(cancelled || emailNow()!==identity.current)return;
        if(data.progress.some(row=>row.task_id===taskId && isCompleted(row))){
          confirmDone();setStartRound(1);return;
        }
        const saved=loadCheckpoint(sessionStorage,checkpointIdentity(),phase);
        checkpoint.current=saved || newRun();
        if(saved?.finished){
          setStatus('Game completed. Save your progress to the LMS.');
          setCanRetry(true);
          // Do not reload the game while a finished checkpoint is awaiting persistence.
          setStartRound(0);
        } else {
          setStartRound(nextResumeRound(saved));
          setStatus(saved?.rounds.length?'Resuming round '+nextResumeRound(saved):'');
        }
      }catch(error){
        if(!cancelled){console.warn('[Tablet Kingdom] Progress verification failed:',error.message);setStatus('Could not verify LMS progress. '+error.message);setStartRound(null);}
      }
    }
    void hydrate();
    return()=>{cancelled=true;mounted.current=false;};
  },[phase,lessonId,pageId,taskId,preview,retryLoad]);

  async function saveCompletion(){
    const state=checkpoint.current;
    if(preview || !state?.finished || saving.current || doneRef.current)return;
    saving.current=true;setCanRetry(false);setStatus('Saving your lesson progress…');
    try {
      const {headers,payload}=auth({phase,runId:state.runId,rounds:state.rounds,completed:true});
      if(!state.attemptSaved){
        // A retry following a lost response must not create another attempt for this run.
        const prior=await fetch(backend()+'/api/activity-attempts?'+query(payload),{headers,cache:'no-store'});
        if(!prior.ok)throw Error('Attempt lookup failed');
        const records=await prior.json();
        if(records?.ok!==true || !Array.isArray(records.attempts))throw Error('Invalid attempt lookup');
        if(!records.attempts.some(attempt=>(attempt.submittedAnswer || attempt.answer)?.runId===state.runId)){
          const response=await fetch(backend()+'/api/activity-attempts',{method:'POST',headers,body:JSON.stringify(payload)});
          const data=await response.json();
          if(!response.ok || data?.ok!==true || !data.attempt?.id)throw Error('Attempt not saved');
        }
        remember({...state,attemptSaved:true});
      }
      // Recheck the session before any second write.
      auth();
      const response=await fetch(backend()+'/api/activity-completions',{method:'POST',headers,body:JSON.stringify({...payload,completionType:'completed',metadata:{phase,runId:state.runId,rounds:state.rounds}})});
      const data=await response.json();
      if(!response.ok || data?.ok!==true || data.completion?.isCompleted!==true || data.completion?.taskId!==taskId)throw Error('Completion not confirmed');
      confirmDone();
      if(mounted.current)setStartRound(value=>value===0?1:value);
    }catch(error){
      console.warn('[Tablet Kingdom] Unable to save phase completion',error);
      if(mounted.current){setStatus('Game completed, but LMS progress could not be saved. Please retry.');setCanRetry(true);}
    }finally{saving.current=false;}
  }

  useEffect(()=>{
    if(preview)return;
    const onMessage=event=>{
      const state=checkpoint.current;
      if(!state || emailNow()!==identity.current || doneRef.current || state.finished)return;
      const result=acceptRoundMessage(event,frame.current?.contentWindow,phase,new Map(state.rounds.map(r=>[r.round,r])));
      if(!result)return;
      remember({...state,rounds:[...result.rounds.values()],finished:result.complete});
      if(result.complete)void saveCompletion();
      else setStatus('Round '+event.data.round+' completed');
    };
    window.addEventListener('message',onMessage);
    return()=>window.removeEventListener('message',onMessage);
  },[phase,preview]);

  return (
    <main className="tablet-kingdom-page">
      <TopNavigation courseId="CK" courseTitle="CK" lessonId={lessonId} pageId={pageId}
        lessonTitle={title} pageTitle="Tablet Kingdom" tasks={[{id:taskId,title:'Tablet Kingdom'}]}
        currentTaskIndex={0} completedTaskIds={done?[taskId]:[]} completedTaskCount={done?1:0}
        totalTaskCount={1} lessonProgressPercent={done?100:0} onBackToCatalog={()=>onBackToCourse(lessonId)} />
      <section className="tablet-kingdom-content">
        {startRound===null && <div role="status" style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:16,padding:24,textAlign:'center',background:'#f5f2fc',color:'#312450'}}>
          <strong>{status}</strong>
          {status.startsWith('Could not') && <button type="button" className="tablet-kingdom-back" onClick={()=>{setStatus('Checking lesson progress…');setRetryLoad(n=>n+1);}}>Retry</button>}
        </div>}
        {startRound>0 && <iframe ref={frame} title={'Tablet Kingdom — '+title}
          src={TABLET_KINGDOM_ORIGIN+'/?embed=1&lms=1&phase='+phase+'&round='+startRound}
          sandbox="allow-scripts allow-same-origin" allow="autoplay; fullscreen" allowFullScreen
          referrerPolicy="no-referrer" className="tablet-kingdom-iframe" />}
      </section>
      <footer className="tablet-kingdom-floating-controls">
        <button type="button" className="tablet-kingdom-back" onClick={()=>onBackToCourse(lessonId)} title="Back to course">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5m7 7-7-7 7-7"/>
          </svg>
          Back to course
        </button>
        <div className={'tablet-kingdom-status'+(done?' is-done':'')} role="status" aria-live="polite">
          {status} {canRetry && <button type="button" onClick={saveCompletion}>Retry save</button>}
          {startRound===null && status.startsWith('Could not') && <button type="button" onClick={()=>{setStatus('Checking lesson progress…');setRetryLoad(n=>n+1);}}>Retry</button>}
        </div>
      </footer>
    </main>
  );
}
