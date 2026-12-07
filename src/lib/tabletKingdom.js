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
