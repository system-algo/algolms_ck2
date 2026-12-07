// Approved phase order; do not derive it from the mutable game journey map.
export const TABLET_KINGDOM_ORIGIN = 'https://game-kingdom.onrender.com';
export const TABLET_KINGDOM_LESSONS = [
  {
    "lessonId": "CK_M1L1",
    "phase": 1,
    "title": "Connect Electricity",
    "pageId": "CK_M1L1_TABLET_KINGDOM",
    "taskId": "tablet-kingdom-phase-1"
  },
  {
    "lessonId": "CK_M1L2",
    "phase": 2,
    "title": "Color the Kingdom",
    "pageId": "CK_M1L2_TABLET_KINGDOM",
    "taskId": "tablet-kingdom-phase-2"
  },
  {
    "lessonId": "CK_M1L3",
    "phase": 3,
    "title": "Spider Cave",
    "pageId": "CK_M1L3_TABLET_KINGDOM",
    "taskId": "tablet-kingdom-phase-3"
  },
  {
    "lessonId": "CK_M1L4",
    "phase": 4,
    "title": "Enchanted Forest",
    "pageId": "CK_M1L4_TABLET_KINGDOM",
    "taskId": "tablet-kingdom-phase-4"
  },
  {
    "lessonId": "CK_M1L5",
    "phase": 5,
    "title": "Lava Mountain",
    "pageId": "CK_M1L5_TABLET_KINGDOM",
    "taskId": "tablet-kingdom-phase-5"
  },
  {
    "lessonId": "CK_M2L1",
    "phase": 6,
    "title": "The Hidden Path",
    "pageId": "CK_M2L1_TABLET_KINGDOM",
    "taskId": "tablet-kingdom-phase-6"
  },
  {
    "lessonId": "CK_M2L2",
    "phase": 7,
    "title": "Approaching the Princess",
    "pageId": "CK_M2L2_TABLET_KINGDOM",
    "taskId": "tablet-kingdom-phase-7"
  },
  {
    "lessonId": "CK_M2L3",
    "phase": 8,
    "title": "Find the Princess",
    "pageId": "CK_M2L3_TABLET_KINGDOM",
    "taskId": "tablet-kingdom-phase-8"
  }
];
export function getTabletKingdomLesson(courseId, lessonId, pageId) {
  return courseId === 'CK' ? TABLET_KINGDOM_LESSONS.find(item => item.lessonId === lessonId && item.pageId === pageId) || null : null;
}
// Public URLs use numbered pages; persisted page/task IDs remain stable.
function publicGamePageId(item) {
  return item.lessonId.replace(/^CK_/,'CK-')+'_1';
}
function findGameRoute(courseId,lessonId,pageId) {
  if(courseId!=='CK'||!lessonId||!pageId)return null;
  return TABLET_KINGDOM_LESSONS.find(item=>item.lessonId===lessonId &&
    (item.pageId===pageId || publicGamePageId(item)===pageId)) || null;
}
export function getPublicPageId(courseId,lessonId,pageId) {
  const item=findGameRoute(courseId,lessonId,pageId);
  return item?publicGamePageId(item):pageId;
}
export function getInternalPageId(courseId,lessonId,pageId) {
  return findGameRoute(courseId,lessonId,pageId)?.pageId || pageId;
}
export function normalizePublicPageUrl(params) {
  const pageId=params.get('page')||'';
  const publicPageId=getPublicPageId(params.get('course')||'CK',params.get('lesson')||'',pageId);
  if(publicPageId===pageId)return false;
  params.set('page',publicPageId);
  return true;
}
// Accept only messages from the currently mounted game and expected phase.
// Embedded mode starts at round 1 and prevents jumping to a different phase.
export function acceptRoundMessage(event, frameWindow, phase, rounds) {
  const d = event?.data;
  if (!frameWindow || event.source !== frameWindow || event.origin !== TABLET_KINGDOM_ORIGIN ||
      !d || d.type !== 'tablet-kingdom:complete' || d.phase !== phase ||
      !Number.isInteger(d.round) || d.round < 1 || d.round > 100 ||
      typeof d.phaseComplete !== 'boolean' || !d.mastery ||
      !Number.isInteger(d.mastery.stars) || d.mastery.stars < 1 || d.mastery.stars > 3) return null;
  if (d.round > rounds.size + 1) return null;
  const updated = new Map(rounds);
  updated.set(d.round, {round:d.round, roundKey:String(d.mastery.roundKey || ''), stars:d.mastery.stars,
    commandCount:Number(d.mastery.commandCount)||0, attempts:Number(d.mastery.attempts)||0,
    hintsUsed:Number(d.mastery.hintsUsed)||0});
  return {rounds:updated, complete:d.phaseComplete && updated.size === d.round};
}

// Checkpoints are a same-tab recovery aid, not a replacement for LMS cloud completion.
// Never read anonymous or another student's checkpoint.
export function checkpointKey(email, phase) {
  const identity = String(email || '').trim().toLowerCase();
  return identity && Number.isInteger(phase) && phase >= 1 && phase <= 8
    ? 'ck2:tablet-kingdom:checkpoint:v1:' + encodeURIComponent(identity) + ':' + phase : null;
}
export function loadCheckpoint(storage, email, phase) {
  const key = checkpointKey(email, phase);
  if (!key) return null;
  try {
    const data = JSON.parse(storage.getItem(key) || 'null');
    if (!data || typeof data.runId !== 'string' || !data.runId || !Array.isArray(data.rounds) ||
        data.rounds.length > 100 || typeof data.finished !== 'boolean') return null;
    if (!data.rounds.every((round,i) => round?.round === i+1 && Number.isInteger(round.stars) && round.stars >= 1 && round.stars <= 3)) return null;
    if (data.finished && !data.rounds.length) return null;
    return {...data, attemptSaved: data.finished && data.attemptSaved === true};
  } catch { return null; }
}
export function saveCheckpoint(storage,email,phase,data) {
  const key=checkpointKey(email,phase); if (!key) return false;
  try { storage.setItem(key,JSON.stringify(data));return true; } catch { return false; }
}
export function clearCheckpoint(storage,email,phase) {
  const key=checkpointKey(email,phase);if(key)try{storage.removeItem(key);}catch{}
}
export function nextResumeRound(checkpoint) {
  return checkpoint && !checkpoint.finished ? checkpoint.rounds.length+1 : 1;
}
