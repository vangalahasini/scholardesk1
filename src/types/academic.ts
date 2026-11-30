export type DayOfWeek = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';

export const DAYS_OF_WEEK: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export type PriorityLevel = 'High' | 'Medium' | 'Low';

export type NavSection =
  | 'overview'
  | 'timetable'
  | 'assignments'
  | 'exams'
  | 'attendance'
  | 'reminders';

export interface Course {
  id: string;
  code: string;
  name: string;
  instructor: string;
  credits: number;
  accentHex: string;
}

export interface TimetableEntry {
  id: string;
  courseId: string;
  day: DayOfWeek;
  startTime: string; // "HH:MM" 24h
  endTime: string;   // "HH:MM" 24h
  room: string;
  sessionType: 'Lecture' | 'Lab' | 'Tutorial' | 'Seminar';
}

export interface Assignment {
  id: string;
  courseId: string;
  title: string;
  notes: string;
  dueDate: string; // "YYYY-MM-DD"
  dueTime: string; // "HH:MM"
  priority: PriorityLevel;
  completed: boolean;
  createdAt: string;
}

export interface ExamTopic {
  id: string;
  label: string;
  done: boolean;
}

export interface Exam {
  id: string;
  courseId: string;
  title: string;
  examDate: string; // "YYYY-MM-DD"
  examTime: string; // "HH:MM"
  durationMinutes: number;
  room: string;
  topics: ExamTopic[];
}

export interface AttendanceRecord {
  courseId: string;
  attended: number;
  total: number;
  targetPercent: number;
}

export interface Reminder {
  id: string;
  title: string;
  courseId?: string;
  remindAt: string; // ISO string "YYYY-MM-DDTHH:MM"
  category: 'Study' | 'Submission' | 'Exam Prep' | 'Admin';
  completed: boolean;
  notified?: boolean;
}

export interface StudentProfile {
  id: string;
  userId: string;
  email: string;
  studentName: string;
  semesterLabel: string;
  major: string;
  academicYear: string;
}

export interface AcademicData {
  studentName: string;
  semesterLabel: string;
  courses: Course[];
  timetable: TimetableEntry[];
  assignments: Assignment[];
  exams: Exam[];
  attendance: AttendanceRecord[];
  reminders: Reminder[];
}
