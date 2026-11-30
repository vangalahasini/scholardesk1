import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import {
  AcademicData,
  Assignment,
  AttendanceRecord,
  Course,
  DayOfWeek,
  Exam,
  ExamTopic,
  PriorityLevel,
  Reminder,
  StudentProfile,
  TimetableEntry,
} from '../types/academic';

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  return supabase;
}

interface ProfileRow {
  id: string;
  user_id: string;
  email: string;
  student_name: string;
  semester_label: string;
  major: string;
  academic_year: string;
}

interface CourseRow {
  id: string;
  user_id: string;
  code: string;
  name: string;
  instructor: string;
  credits: number;
  accent_hex: string;
}

interface TimetableRow {
  id: string;
  user_id: string;
  course_id: string;
  day: DayOfWeek;
  start_time: string;
  end_time: string;
  room: string;
  session_type: TimetableEntry['sessionType'];
}

interface AssignmentRow {
  id: string;
  user_id: string;
  course_id: string;
  title: string;
  notes: string;
  due_date: string;
  due_time: string;
  priority: PriorityLevel;
  completed: boolean;
  created_at: string;
}

interface ExamRow {
  id: string;
  user_id: string;
  course_id: string;
  title: string;
  exam_date: string;
  exam_time: string;
  duration_minutes: number;
  room: string;
  topics: ExamTopic[];
}

interface AttendanceRow {
  id: string;
  user_id: string;
  course_id: string;
  attended: number;
  total: number;
  target_percent: number;
}

interface ReminderRow {
  id: string;
  user_id: string;
  course_id: string | null;
  title: string;
  remind_at: string;
  category: Reminder['category'];
  completed: boolean;
  notified: boolean;
}

function mapProfile(row: ProfileRow): StudentProfile {
  return {
    id: row.id,
    userId: row.user_id,
    email: row.email,
    studentName: row.student_name,
    semesterLabel: row.semester_label,
    major: row.major ?? '',
    academicYear: row.academic_year ?? '',
  };
}

function mapCourse(row: CourseRow): Course {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    instructor: row.instructor,
    credits: row.credits,
    accentHex: row.accent_hex,
  };
}

function mapTimetable(row: TimetableRow): TimetableEntry {
  return {
    id: row.id,
    courseId: row.course_id,
    day: row.day,
    startTime: row.start_time,
    endTime: row.end_time,
    room: row.room,
    sessionType: row.session_type,
  };
}

function mapAssignment(row: AssignmentRow): Assignment {
  return {
    id: row.id,
    courseId: row.course_id,
    title: row.title,
    notes: row.notes ?? '',
    dueDate: row.due_date,
    dueTime: row.due_time,
    priority: row.priority,
    completed: row.completed,
    createdAt: row.created_at,
  };
}

function mapExam(row: ExamRow): Exam {
  return {
    id: row.id,
    courseId: row.course_id,
    title: row.title,
    examDate: row.exam_date,
    examTime: row.exam_time,
    durationMinutes: row.duration_minutes,
    room: row.room,
    topics: Array.isArray(row.topics) ? row.topics : [],
  };
}

function mapAttendance(row: AttendanceRow): AttendanceRecord {
  return {
    courseId: row.course_id,
    attended: row.attended,
    total: row.total,
    targetPercent: row.target_percent,
  };
}

function mapReminder(row: ReminderRow): Reminder {
  return {
    id: row.id,
    title: row.title,
    courseId: row.course_id ?? undefined,
    remindAt: row.remind_at,
    category: row.category,
    completed: row.completed,
    notified: row.notified,
  };
}

export async function ensureAndLoadUserWorkspace(user: User): Promise<{
  profile: StudentProfile;
  data: AcademicData;
}> {
  const client = requireClient();

  const profileRes = await client
    .from('profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle<ProfileRow>();

  if (profileRes.error) {
    throw new Error(profileRes.error.message);
  }

  let profileRow = profileRes.data;

  if (!profileRow) {
    const metadataName =
      typeof user.user_metadata?.student_name === 'string'
        ? user.user_metadata.student_name.trim()
        : '';
    const fallbackName = metadataName || user.email?.split('@')[0] || 'Student';
    const fallbackSemester =
      typeof user.user_metadata?.semester_label === 'string' &&
      user.user_metadata.semester_label.trim()
        ? user.user_metadata.semester_label.trim()
        : 'Current Term';

    const insertRes = await client
      .from('profiles')
      .upsert(
        {
          id: user.id,
          user_id: user.id,
          email: user.email ?? '',
          student_name: fallbackName,
          semester_label: fallbackSemester,
          major: '',
          academic_year: '',
        },
        { onConflict: 'id' }
      )
      .select('*')
      .single<ProfileRow>();

    if (insertRes.error) {
      throw new Error(insertRes.error.message);
    }
    profileRow = insertRes.data;
  }

  const [coursesRes, timetableRes, assignmentsRes, examsRes, attendanceRes, remindersRes] =
    await Promise.all([
      client
        .from('courses')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true })
        .returns<CourseRow[]>(),
      client
        .from('timetable_entries')
        .select('*')
        .eq('user_id', user.id)
        .order('start_time', { ascending: true })
        .returns<TimetableRow[]>(),
      client
        .from('assignments')
        .select('*')
        .eq('user_id', user.id)
        .order('due_date', { ascending: true })
        .returns<AssignmentRow[]>(),
      client
        .from('exams')
        .select('*')
        .eq('user_id', user.id)
        .order('exam_date', { ascending: true })
        .returns<ExamRow[]>(),
      client
        .from('attendance_records')
        .select('*')
        .eq('user_id', user.id)
        .returns<AttendanceRow[]>(),
      client
        .from('reminders')
        .select('*')
        .eq('user_id', user.id)
        .order('remind_at', { ascending: true })
        .returns<ReminderRow[]>(),
    ]);

  const firstErr =
    coursesRes.error ||
    timetableRes.error ||
    assignmentsRes.error ||
    examsRes.error ||
    attendanceRes.error ||
    remindersRes.error;

  if (firstErr) {
    throw new Error(firstErr.message);
  }

  const profile = mapProfile(profileRow);

  return {
    profile,
    data: {
      studentName: profile.studentName,
      semesterLabel: profile.semesterLabel,
      courses: (coursesRes.data ?? []).map(mapCourse),
      timetable: (timetableRes.data ?? []).map(mapTimetable),
      assignments: (assignmentsRes.data ?? []).map(mapAssignment),
      exams: (examsRes.data ?? []).map(mapExam),
      attendance: (attendanceRes.data ?? []).map(mapAttendance),
      reminders: (remindersRes.data ?? []).map(mapReminder),
    },
  };
}

export async function updateStudentProfile(
  userId: string,
  updates: Pick<StudentProfile, 'studentName' | 'semesterLabel' | 'major' | 'academicYear'>
): Promise<StudentProfile> {
  const client = requireClient();
  const { data, error } = await client
    .from('profiles')
    .update({
      student_name: updates.studentName.trim(),
      semester_label: updates.semesterLabel.trim() || 'Current Term',
      major: updates.major.trim(),
      academic_year: updates.academicYear.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .select('*')
    .single<ProfileRow>();

  if (error) throw new Error(error.message);
  return mapProfile(data);
}

export async function createCourse(userId: string, course: Omit<Course, 'id'>): Promise<Course> {
  const client = requireClient();
  const { data, error } = await client
    .from('courses')
    .insert({
      user_id: userId,
      code: course.code,
      name: course.name,
      instructor: course.instructor,
      credits: course.credits,
      accent_hex: course.accentHex,
    })
    .select('*')
    .single<CourseRow>();

  if (error) throw new Error(error.message);

  // Initialize an attendance row for the new course
  await client.from('attendance_records').upsert(
    {
      user_id: userId,
      course_id: data.id,
      attended: 0,
      total: 0,
      target_percent: 75,
    },
    { onConflict: 'user_id,course_id' }
  );

  return mapCourse(data);
}

export async function deleteCourse(userId: string, courseId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('courses')
    .delete()
    .eq('id', courseId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function saveTimetableEntry(
  userId: string,
  entry: Omit<TimetableEntry, 'id'>,
  existingId?: string
): Promise<TimetableEntry> {
  const client = requireClient();
  const payload = {
    user_id: userId,
    course_id: entry.courseId,
    day: entry.day,
    start_time: entry.startTime,
    end_time: entry.endTime,
    room: entry.room,
    session_type: entry.sessionType,
  };

  if (existingId) {
    const { data, error } = await client
      .from('timetable_entries')
      .update(payload)
      .eq('id', existingId)
      .eq('user_id', userId)
      .select('*')
      .single<TimetableRow>();
    if (error) throw new Error(error.message);
    return mapTimetable(data);
  }

  const { data, error } = await client
    .from('timetable_entries')
    .insert(payload)
    .select('*')
    .single<TimetableRow>();
  if (error) throw new Error(error.message);
  return mapTimetable(data);
}

export async function deleteTimetableEntry(userId: string, id: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('timetable_entries')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function saveAssignment(
  userId: string,
  payload: Omit<Assignment, 'id' | 'createdAt' | 'completed'>,
  existingId?: string
): Promise<Assignment> {
  const client = requireClient();
  const row = {
    user_id: userId,
    course_id: payload.courseId,
    title: payload.title,
    notes: payload.notes,
    due_date: payload.dueDate,
    due_time: payload.dueTime,
    priority: payload.priority,
  };

  if (existingId) {
    const { data, error } = await client
      .from('assignments')
      .update(row)
      .eq('id', existingId)
      .eq('user_id', userId)
      .select('*')
      .single<AssignmentRow>();
    if (error) throw new Error(error.message);
    return mapAssignment(data);
  }

  const { data, error } = await client
    .from('assignments')
    .insert({ ...row, completed: false })
    .select('*')
    .single<AssignmentRow>();
  if (error) throw new Error(error.message);
  return mapAssignment(data);
}

export async function setAssignmentCompleted(
  userId: string,
  id: string,
  completed: boolean
): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('assignments')
    .update({ completed })
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function deleteAssignment(userId: string, id: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('assignments')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function saveExam(
  userId: string,
  payload: Omit<Exam, 'id'>,
  existingId?: string
): Promise<Exam> {
  const client = requireClient();
  const row = {
    user_id: userId,
    course_id: payload.courseId,
    title: payload.title,
    exam_date: payload.examDate,
    exam_time: payload.examTime,
    duration_minutes: payload.durationMinutes,
    room: payload.room,
    topics: payload.topics,
  };

  if (existingId) {
    const { data, error } = await client
      .from('exams')
      .update(row)
      .eq('id', existingId)
      .eq('user_id', userId)
      .select('*')
      .single<ExamRow>();
    if (error) throw new Error(error.message);
    return mapExam(data);
  }

  const { data, error } = await client
    .from('exams')
    .insert(row)
    .select('*')
    .single<ExamRow>();
  if (error) throw new Error(error.message);
  return mapExam(data);
}

export async function updateExamTopics(
  userId: string,
  examId: string,
  topics: ExamTopic[]
): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('exams')
    .update({ topics })
    .eq('id', examId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function deleteExam(userId: string, id: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('exams')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function upsertAttendance(
  userId: string,
  record: AttendanceRecord
): Promise<AttendanceRecord> {
  const client = requireClient();
  const { data, error } = await client
    .from('attendance_records')
    .upsert(
      {
        user_id: userId,
        course_id: record.courseId,
        attended: record.attended,
        total: record.total,
        target_percent: record.targetPercent,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,course_id' }
    )
    .select('*')
    .single<AttendanceRow>();

  if (error) throw new Error(error.message);
  return mapAttendance(data);
}

export async function createReminder(
  userId: string,
  payload: Omit<Reminder, 'id' | 'completed'>
): Promise<Reminder> {
  const client = requireClient();
  const { data, error } = await client
    .from('reminders')
    .insert({
      user_id: userId,
      course_id: payload.courseId || null,
      title: payload.title,
      remind_at: payload.remindAt,
      category: payload.category,
      completed: false,
      notified: false,
    })
    .select('*')
    .single<ReminderRow>();

  if (error) throw new Error(error.message);
  return mapReminder(data);
}

export async function updateReminder(
  userId: string,
  id: string,
  updates: Partial<Pick<Reminder, 'completed' | 'notified' | 'remindAt'>>
): Promise<void> {
  const client = requireClient();
  const patch: Record<string, unknown> = {};
  if (typeof updates.completed === 'boolean') patch.completed = updates.completed;
  if (typeof updates.notified === 'boolean') patch.notified = updates.notified;
  if (typeof updates.remindAt === 'string') patch.remind_at = updates.remindAt;

  const { error } = await client
    .from('reminders')
    .update(patch)
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function deleteReminder(userId: string, id: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('reminders')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function importAcademicBackup(
  userId: string,
  backup: AcademicData
): Promise<void> {
  const client = requireClient();

  // Map old course IDs from exported JSON to newly inserted Supabase UUIDs
  const courseIdMap = new Map<string, string>();

  for (const c of backup.courses) {
    const inserted = await createCourse(userId, {
      code: c.code,
      name: c.name,
      instructor: c.instructor,
      credits: c.credits,
      accentHex: c.accentHex,
    });
    courseIdMap.set(c.id, inserted.id);
  }

  for (const tt of backup.timetable ?? []) {
    const mappedCourseId = courseIdMap.get(tt.courseId);
    if (!mappedCourseId) continue;
    await saveTimetableEntry(userId, {
      courseId: mappedCourseId,
      day: tt.day,
      startTime: tt.startTime,
      endTime: tt.endTime,
      room: tt.room,
      sessionType: tt.sessionType,
    });
  }

  for (const asg of backup.assignments ?? []) {
    const mappedCourseId = courseIdMap.get(asg.courseId);
    if (!mappedCourseId) continue;
    const saved = await saveAssignment(userId, {
      courseId: mappedCourseId,
      title: asg.title,
      notes: asg.notes ?? '',
      dueDate: asg.dueDate,
      dueTime: asg.dueTime,
      priority: asg.priority,
    });
    if (asg.completed) {
      await setAssignmentCompleted(userId, saved.id, true);
    }
  }

  for (const exm of backup.exams ?? []) {
    const mappedCourseId = courseIdMap.get(exm.courseId);
    if (!mappedCourseId) continue;
    await saveExam(userId, {
      courseId: mappedCourseId,
      title: exm.title,
      examDate: exm.examDate,
      examTime: exm.examTime,
      durationMinutes: exm.durationMinutes,
      room: exm.room,
      topics: exm.topics ?? [],
    });
  }

  for (const att of backup.attendance ?? []) {
    const mappedCourseId = courseIdMap.get(att.courseId);
    if (!mappedCourseId) continue;
    await upsertAttendance(userId, {
      courseId: mappedCourseId,
      attended: att.attended,
      total: att.total,
      targetPercent: att.targetPercent,
    });
  }

  for (const rem of backup.reminders ?? []) {
    const mappedCourseId = rem.courseId ? courseIdMap.get(rem.courseId) : undefined;
    const created = await createReminder(userId, {
      title: rem.title,
      courseId: mappedCourseId,
      remindAt: rem.remindAt,
      category: rem.category,
    });
    if (rem.completed) {
      await updateReminder(userId, created.id, { completed: true });
    }
  }

  if (backup.semesterLabel?.trim()) {
    await client
      .from('profiles')
      .update({
        semester_label: backup.semesterLabel.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);
  }
}
