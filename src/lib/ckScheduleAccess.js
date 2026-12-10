import mapping from '../config/mapping.json';

export function ckScheduleAccess(rows, lessonNumber, baseline = 2) {
  if (!Number.isInteger(lessonNumber) || lessonNumber < 1 || lessonNumber > 32) return false;
  if (lessonNumber <= baseline) return true;
  return (Array.isArray(rows) ? rows : []).some(row => {
    const code = String(row.lms_course_id || '').toUpperCase();
    if (code !== 'CK' && code !== 'CK2') return false;
    const topic = String(row.topic_id || '').trim();
    if (/^\d+$/.test(topic)) {
      const n = Number(topic);
      // Preserve numeric cumulative unlock semantics; older CK2 schedules start after eight introductory games.
      const cutoff = code === 'CK2' && n > 0 && n < 9 ? n + 8 : n;
      return n > 0 && lessonNumber <= cutoff;
    }
    const mapped = mapping.globalLessonNumbers?.[topic.toUpperCase()];
    return Number.isInteger(mapped) && mapped === lessonNumber;
  });
}
