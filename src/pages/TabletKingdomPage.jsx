import { useEffect, useRef, useState } from 'react';
import TopNavigation from '../components/TopNavigation.jsx';
import { buildAuthenticatedActivityAttempt } from '../lib/ck2BackendAttempt.js';
import { TABLET_KINGDOM_ORIGIN, acceptRoundMessage } from '../lib/tabletKingdom.js';

const read = key => sessionStorage.getItem(key) || localStorage.getItem(key) || '';
const isCompleted = row => row?.is_completed === true || ['completed','correct','passed','done'].includes(String(row?.status || '').toLowerCase());

export default function TabletKingdomPage({lesson, role, onBackToCourse}) {
  const {phase, lessonId, pageId, taskId, title} = lesson;
  const preview = role !== 'student';
  const frame = useRef(null);
  const rounds = useRef(new Map());
  const finished = useRef(false);
  const saving = useRef(false);
  const doneRef = useRef(false);
  const mounted = useRef(true);
  const identity = useRef(read('lms_student_email').trim().toLowerCase());
  const [done,setDone] = useState(false);
  const [status,setStatus] = useState(preview ? 'Teacher preview — progress is not recorded.' : '');
  const [canRetry,setCanRetry] = useState(false);

  useEffect(() => {
    mounted.current = true;
    if (preview) return () => {mounted.current = false;};
    const url = read('lms_supabase_url').replace(/\/+$/, '');
    const key = read('lms_supabase_key');
    const token = read('lms_access_token');
    if (url && key && token && identity.current) {
      const filters = new URLSearchParams({user_id:'eq.'+identity.current,course_id:'eq.CK2',lesson_id:'eq.'+lessonId,page_id:'eq.'+pageId,task_id:'eq.'+taskId,select:'status,is_completed'});
      fetch(url+'/rest/v1/activity_progress?'+filters,{headers:{apikey:key,Authorization:'Bearer '+token}})
        .then(res => {if(!res.ok) throw Error('Progress lookup failed');return res.json();})
        .then(rows => {if(mounted.current && Array.isArray(rows) && rows.some(isCompleted)){doneRef.current=true;setDone(true);setStatus('Completed — you can replay the game.');}})
        .catch(()=>{});
    }
    return () => {mounted.current=false;};
  }, [lessonId,pageId,taskId,preview]);

  async function saveCompletion() {
    if (preview || !finished.current || saving.current || doneRef.current) return;
    saving.current=true;setCanRetry(false);setStatus('Saving your lesson progress…');
    try {
      const email=read('lms_student_email').trim().toLowerCase();
      if (!email || email !== identity.current) throw Error('Student session changed');
      const base=String(import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || read('lms_backend_url')).trim().replace(/\/+$/,'');
      if (!base) throw Error('LMS backend URL is not configured');
      const {headers,payload}=buildAuthenticatedActivityAttempt({
        studentEmail:email,accessToken:read('lms_access_token'),courseId:'CK',lessonId,pageId,taskId,
        activityType:'tablet-kingdom',answer:{phase,rounds:[...rounds.current.values()],completed:true}
      });
      const attempt=await fetch(base+'/api/activity-attempts',{method:'POST',headers,body:JSON.stringify(payload)});
      if(!attempt.ok || (await attempt.json())?.ok !== true) throw Error('Attempt not saved');
      const completion=await fetch(base+'/api/activity-completions',{method:'POST',headers,body:JSON.stringify({...payload,completionType:'submitted'})});
      if(!completion.ok || (await completion.json())?.ok !== true) throw Error('Completion not saved');
      doneRef.current=true;
      if(mounted.current){setDone(true);setStatus('Completed!');}
    } catch(error) {
      console.warn('[Tablet Kingdom] Unable to save phase completion',error);
      if(mounted.current){setStatus('Game completed, but LMS progress could not be saved. Please retry.');setCanRetry(true);}
    } finally {saving.current=false;}
  }

  useEffect(()=>{
    if(preview) return;
    const onMessage=event=>{
      if (doneRef.current || finished.current) return;
      const result=acceptRoundMessage(event,frame.current?.contentWindow,phase,rounds.current);
      if(!result)return;
      rounds.current=result.rounds;
      if(result.complete){finished.current=true;void saveCompletion();}
      else setStatus('Round '+event.data.round+' completed');
    };
    window.addEventListener('message',onMessage);
    return()=>window.removeEventListener('message',onMessage);
  },[phase,preview]);

  return (
    <main style={{minHeight:'100dvh',background:'#f7f3ff'}}>
      <TopNavigation courseId="CK" courseTitle="Coding Knight" lessonId={lessonId} pageId={pageId}
        lessonTitle={title} pageTitle="Tablet Kingdom" tasks={[{id:taskId,title:'Tablet Kingdom'}]}
        currentTaskIndex={0} completedTaskIds={done?[taskId]:[]} completedTaskCount={done?1:0}
        totalTaskCount={1} lessonProgressPercent={done?100:0} onBackToCatalog={()=>onBackToCourse(lessonId)} />
      <section style={{maxWidth:1440,margin:'0 auto',padding:'12px 16px 20px'}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap',marginBottom:10}}>
          <button type="button" onClick={()=>onBackToCourse(lessonId)} style={{padding:'10px 16px',border:0,borderRadius:10,background:'#e5e0ed',cursor:'pointer',fontWeight:700}}>← Back to course</button>
          <div role="status" aria-live="polite">{status} {canRetry && <button type="button" onClick={saveCompletion}>Retry save</button>}</div>
        </div>
        <iframe ref={frame} title={'Tablet Kingdom — '+title}
          src={TABLET_KINGDOM_ORIGIN+'/?embed=1&phase='+phase}
          sandbox="allow-scripts allow-same-origin" allow="autoplay; fullscreen" allowFullScreen
          referrerPolicy="no-referrer" style={{display:'block',width:'100%',height:'max(560px, calc(100dvh - 150px))',border:0,borderRadius:16,background:'#fff'}} />
      </section>
    </main>
  );
}
