// Resolve the data namespace from the signed-in student's selected classroom.
// Do not infer enrollment from the public CK asset route.
export function selectCkCourseCode(rows, classroomRef) {
  const ref = String(classroomRef || '').trim();
  if (!ref || !Array.isArray(rows)) throw new Error('Missing classroom enrollment.');
  const matching = rows.filter(row => {
    const code = String(row.course_code || '').trim().toUpperCase();
    return ['CK','CK2'].includes(code) && row.role === 'student' &&
      (String(row.course_id) === ref || (['CK','CK2'].includes(ref.toUpperCase()) && code === ref.toUpperCase()));
  });
  const codes = [...new Set(matching.map(row => String(row.course_code).trim().toUpperCase()))];
  if (codes.length !== 1) throw new Error('No matching Coding Knight enrollment. Reopen the course from the LMS.');
  return codes[0];
}
export async function resolveCkCourseCode({supabaseUrl, supabaseKey, accessToken, email, classroomRef, fetcher = fetch}) {
  if (!supabaseUrl || !supabaseKey || !accessToken || !email || !classroomRef) throw new Error('Incomplete LMS session. Reopen the course from the LMS.');
  const params = new URLSearchParams({email:'eq.'+email, role:'eq.student',select:'course_id,course_code,role'});
  if (['CK','CK2'].includes(classroomRef.toUpperCase())) params.set('course_code','eq.'+classroomRef.toUpperCase());
  else params.set('course_id','eq.'+classroomRef);
  const response = await fetcher(supabaseUrl.replace(/\/+$/,'')+'/rest/v1/classroom_course_members?'+params,{headers:{apikey:supabaseKey,Authorization:'Bearer '+accessToken},cache:'no-store'});
  if (!response.ok) throw new Error('Enrollment lookup failed (HTTP '+response.status+').');
  return selectCkCourseCode(await response.json(),classroomRef);
}
