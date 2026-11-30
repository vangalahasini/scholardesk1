import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  Bell,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Download,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Percent,
  Sun,
  Timer,
  Upload,
  UserCircle,
  X,
} from 'lucide-react';
import { AssignmentsView } from './components/AssignmentsView';
import { AttendanceView } from './components/AttendanceView';
import { AuthMode, AuthView } from './components/AuthView';
import { CoursesModal } from './components/CoursesModal';
import { ExamsView } from './components/ExamsView';
import { OverviewView } from './components/OverviewView';
import { ProfileModal } from './components/ProfileModal';
import { RemindersView } from './components/RemindersView';
import { TimetableView } from './components/TimetableView';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  createCourse as dbCreateCourse,
  createReminder as dbCreateReminder,
  deleteAssignment as dbDeleteAssignment,
  deleteCourse as dbDeleteCourse,
  deleteExam as dbDeleteExam,
  deleteReminder as dbDeleteReminder,
  deleteTimetableEntry as dbDeleteTimetableEntry,
  ensureAndLoadUserWorkspace,
  importAcademicBackup,
  saveAssignment as dbSaveAssignment,
  saveExam as dbSaveExam,
  saveTimetableEntry as dbSaveTimetableEntry,
  setAssignmentCompleted as dbSetAssignmentCompleted,
  updateExamTopics as dbUpdateExamTopics,
  updateReminder as dbUpdateReminder,
  updateStudentProfile as dbUpdateStudentProfile,
  upsertAttendance as dbUpsertAttendance,
} from './services/academicService';
import {
  AcademicData,
  Assignment,
  Course,
  Exam,
  NavSection,
  Reminder,
  StudentProfile,
  TimetableEntry,
} from './types/academic';
import { toDateInputString } from './utils/academicMath';

const THEME_KEY = 'scholardesk_theme_v1';

const EMPTY_DATA: AcademicData = {
  studentName: 'Student',
  semesterLabel: 'Current Term',
  courses: [],
  timetable: [],
  assignments: [],
  exams: [],
  attendance: [],
  reminders: [],
};

const NAV_ITEMS: {
  key: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'timetable', label: 'Timetable', icon: CalendarDays },
  { key: 'assignments', label: 'Assignments', icon: CheckSquare },
  { key: 'exams', label: 'Exams', icon: Timer },
  { key: 'attendance', label: 'Attendance', icon: Percent },
  { key: 'reminders', label: 'Reminders', icon: Bell },
];

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>(() => {
    if (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')) {
      return 'reset';
    }
    return 'login';
  });

  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [data, setData] = useState<AcademicData>(EMPTY_DATA);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [coursesModalOpen, setCoursesModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Initialize and subscribe to Supabase Auth session
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthReady(true);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data: sessionData }) => {
      if (!mounted) return;
      setSession(sessionData.session ?? null);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      setAuthReady(true);

      if (event === 'PASSWORD_RECOVERY') {
        setAuthMode('reset');
      } else if (event === 'SIGNED_OUT') {
        setProfile(null);
        setData(EMPTY_DATA);
        setActiveSection('overview');
        setAuthMode('login');
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const loadWorkspace = useCallback(async (activeSession: Session) => {
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const result = await ensureAndLoadUserWorkspace(activeSession.user);
      setProfile(result.profile);
      setData(result.data);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to load your ScholarDesk workspace.'
      );
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  // Load current user's personal Supabase workspace whenever user changes
  useEffect(() => {
    if (!session?.user || authMode === 'reset') {
      return;
    }
    void loadWorkspace(session);
  }, [session?.user?.id, authMode, loadWorkspace, session]);

  // 1-second clock tick for live exam countdowns & reminder checks
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Auto-hide toast after 4 seconds
  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Check for due reminders and persist notified flag in Supabase
  useEffect(() => {
    if (!session?.user) return;
    const userId = session.user.id;

    const dueUnnotified = data.reminders.filter((rem) => {
      if (rem.completed || rem.notified) return false;
      const trigger = new Date(rem.remindAt).getTime();
      return !Number.isNaN(trigger) && trigger <= nowMs && nowMs - trigger < 60_000;
    });

    if (dueUnnotified.length > 0) {
      setData((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) =>
          dueUnnotified.some((d) => d.id === r.id) ? { ...r, notified: true } : r
        ),
      }));

      dueUnnotified.forEach((rem) => {
        void dbUpdateReminder(userId, rem.id, { notified: true }).catch(() => undefined);
        setToastMessage(`Reminder: ${rem.title}`);
        if (notificationPermission === 'granted' && typeof Notification !== 'undefined') {
          try {
            new Notification('ScholarDesk Reminder', { body: rem.title });
          } catch {
            // ignore notification errors
          }
        }
      });
    }
  }, [data.reminders, nowMs, notificationPermission, session]);

  const requestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
      if (result === 'granted') {
        setToastMessage('Browser alerts enabled for scheduled reminders.');
      }
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    if (!supabase) return;
    try {
      await supabase.auth.signOut();
      setSession(null);
      setProfile(null);
      setData(EMPTY_DATA);
      setMobileMenuOpen(false);
      setAuthMode('login');
    } catch {
      setToastMessage('Failed to log out. Please try again.');
    }
  };

  const handleSaveProfile = async (
    updates: Pick<StudentProfile, 'studentName' | 'semesterLabel' | 'major' | 'academicYear'>
  ) => {
    if (!session?.user) return;
    const updated = await dbUpdateStudentProfile(session.user.id, updates);
    setProfile(updated);
    setData((prev) => ({
      ...prev,
      studentName: updated.studentName,
      semesterLabel: updated.semesterLabel,
    }));
    setToastMessage('Profile updated.');
  };

  // Course CRUD
  const handleAddCourse = async (course: Omit<Course, 'id'>) => {
    if (!session?.user) return;
    try {
      const created = await dbCreateCourse(session.user.id, course);
      setData((prev) => ({
        ...prev,
        courses: [...prev.courses, created],
        attendance: [
          ...prev.attendance,
          { courseId: created.id, attended: 0, total: 0, targetPercent: 75 },
        ],
      }));
      setToastMessage(`Added ${created.code}`);
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Could not add course.');
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!session?.user) return;
    try {
      await dbDeleteCourse(session.user.id, courseId);
      setData((prev) => ({
        ...prev,
        courses: prev.courses.filter((c) => c.id !== courseId),
        timetable: prev.timetable.filter((t) => t.courseId !== courseId),
        assignments: prev.assignments.filter((a) => a.courseId !== courseId),
        exams: prev.exams.filter((e) => e.courseId !== courseId),
        attendance: prev.attendance.filter((a) => a.courseId !== courseId),
        reminders: prev.reminders.map((r) =>
          r.courseId === courseId ? { ...r, courseId: undefined } : r
        ),
      }));
      setToastMessage('Course removed.');
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Could not remove course.');
    }
  };

  // Timetable CRUD
  const handleSaveTimetable = async (entry: Omit<TimetableEntry, 'id'>, existingId?: string) => {
    if (!session?.user) return;
    try {
      const saved = await dbSaveTimetableEntry(session.user.id, entry, existingId);
      setData((prev) => {
        if (existingId) {
          return {
            ...prev,
            timetable: prev.timetable.map((t) => (t.id === existingId ? saved : t)),
          };
        }
        return {
          ...prev,
          timetable: [...prev.timetable, saved],
        };
      });
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Could not save class session.');
    }
  };

  const handleDeleteTimetable = async (id: string) => {
    if (!session?.user) return;
    try {
      await dbDeleteTimetableEntry(session.user.id, id);
      setData((prev) => ({
        ...prev,
        timetable: prev.timetable.filter((t) => t.id !== id),
      }));
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Could not delete class session.');
    }
  };

  // Assignment CRUD
  const handleToggleAssignment = async (id: string) => {
    if (!session?.user) return;
    const target = data.assignments.find((a) => a.id === id);
    if (!target) return;
    const nextCompleted = !target.completed;

    setData((prev) => ({
      ...prev,
      assignments: prev.assignments.map((a) =>
        a.id === id ? { ...a, completed: nextCompleted } : a
      ),
    }));

    try {
      await dbSetAssignmentCompleted(session.user.id, id, nextCompleted);
    } catch (err) {
      setData((prev) => ({
        ...prev,
        assignments: prev.assignments.map((a) =>
          a.id === id ? { ...a, completed: target.completed } : a
        ),
      }));
      setToastMessage(err instanceof Error ? err.message : 'Could not update assignment.');
    }
  };

  const handleSaveAssignment = async (
    payload: Omit<Assignment, 'id' | 'createdAt' | 'completed'>,
    existingId?: string
  ) => {
    if (!session?.user) return;
    try {
      const saved = await dbSaveAssignment(session.user.id, payload, existingId);
      setData((prev) => {
        if (existingId) {
          return {
            ...prev,
            assignments: prev.assignments.map((a) => (a.id === existingId ? saved : a)),
          };
        }
        return {
          ...prev,
          assignments: [...prev.assignments, saved],
        };
      });
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Could not save assignment.');
    }
  };

  const handleDeleteAssignment = async (id: string) => {
    if (!session?.user) return;
    try {
      await dbDeleteAssignment(session.user.id, id);
      setData((prev) => ({
        ...prev,
        assignments: prev.assignments.filter((a) => a.id !== id),
      }));
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Could not delete assignment.');
    }
  };

  // Exam CRUD
  const handleSaveExam = async (payload: Omit<Exam, 'id'>, existingId?: string) => {
    if (!session?.user) return;
    try {
      const saved = await dbSaveExam(session.user.id, payload, existingId);
      setData((prev) => {
        if (existingId) {
          return {
            ...prev,
            exams: prev.exams.map((e) => (e.id === existingId ? saved : e)),
          };
        }
        return {
          ...prev,
          exams: [...prev.exams, saved],
        };
      });
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Could not save exam.');
    }
  };

  const handleDeleteExam = async (id: string) => {
    if (!session?.user) return;
    try {
      await dbDeleteExam(session.user.id, id);
      setData((prev) => ({
        ...prev,
        exams: prev.exams.filter((e) => e.id !== id),
      }));
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Could not delete exam.');
    }
  };

  const handleToggleExamTopic = async (examId: string, topicId: string) => {
    if (!session?.user) return;
    const exam = data.exams.find((e) => e.id === examId);
    if (!exam) return;
    const nextTopics = exam.topics.map((t) => (t.id === topicId ? { ...t, done: !t.done } : t));

    setData((prev) => ({
      ...prev,
      exams: prev.exams.map((e) => (e.id === examId ? { ...e, topics: nextTopics } : e)),
    }));

    try {
      await dbUpdateExamTopics(session.user.id, examId, nextTopics);
    } catch (err) {
      setData((prev) => ({
        ...prev,
        exams: prev.exams.map((e) => (e.id === examId ? { ...e, topics: exam.topics } : e)),
      }));
      setToastMessage(err instanceof Error ? err.message : 'Could not update syllabus topic.');
    }
  };

  const handleAddExamTopic = async (examId: string, label: string) => {
    if (!session?.user) return;
    const exam = data.exams.find((e) => e.id === examId);
    if (!exam) return;
    const nextTopics = [...exam.topics, { id: `top-${Date.now()}`, label, done: false }];

    setData((prev) => ({
      ...prev,
      exams: prev.exams.map((e) => (e.id === examId ? { ...e, topics: nextTopics } : e)),
    }));

    try {
      await dbUpdateExamTopics(session.user.id, examId, nextTopics);
    } catch (err) {
      setData((prev) => ({
        ...prev,
        exams: prev.exams.map((e) => (e.id === examId ? { ...e, topics: exam.topics } : e)),
      }));
      setToastMessage(err instanceof Error ? err.message : 'Could not add syllabus topic.');
    }
  };

  // Attendance updates
  const handleLogAttendance = async (
    courseId: string,
    attendedDelta: number,
    totalDelta: number
  ) => {
    if (!session?.user) return;
    const current = data.attendance.find((a) => a.courseId === courseId) ?? {
      courseId,
      attended: 0,
      total: 0,
      targetPercent: 75,
    };
    const nextRecord = {
      ...current,
      attended: Math.max(0, current.attended + attendedDelta),
      total: Math.max(0, current.total + totalDelta),
    };

    setData((prev) => {
      const exists = prev.attendance.some((a) => a.courseId === courseId);
      return {
        ...prev,
        attendance: exists
          ? prev.attendance.map((a) => (a.courseId === courseId ? nextRecord : a))
          : [...prev.attendance, nextRecord],
      };
    });

    try {
      await dbUpsertAttendance(session.user.id, nextRecord);
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Could not save attendance.');
    }
  };

  const handleUpdateAttendance = async (
    courseId: string,
    attended: number,
    total: number,
    targetPercent: number
  ) => {
    if (!session?.user) return;
    const nextRecord = { courseId, attended, total, targetPercent };

    setData((prev) => {
      const exists = prev.attendance.some((a) => a.courseId === courseId);
      return {
        ...prev,
        attendance: exists
          ? prev.attendance.map((a) => (a.courseId === courseId ? nextRecord : a))
          : [...prev.attendance, nextRecord],
      };
    });

    try {
      await dbUpsertAttendance(session.user.id, nextRecord);
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Could not update attendance.');
    }
  };

  // Reminders CRUD
  const handleAddReminder = async (payload: Omit<Reminder, 'id' | 'completed'>) => {
    if (!session?.user) return;
    try {
      const created = await dbCreateReminder(session.user.id, payload);
      setData((prev) => ({
        ...prev,
        reminders: [...prev.reminders, created],
      }));
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Could not save reminder.');
    }
  };

  const handleToggleReminder = async (id: string) => {
    if (!session?.user) return;
    const target = data.reminders.find((r) => r.id === id);
    if (!target) return;
    const nextCompleted = !target.completed;

    setData((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => (r.id === id ? { ...r, completed: nextCompleted } : r)),
    }));

    try {
      await dbUpdateReminder(session.user.id, id, { completed: nextCompleted });
    } catch (err) {
      setData((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) =>
          r.id === id ? { ...r, completed: target.completed } : r
        ),
      }));
      setToastMessage(err instanceof Error ? err.message : 'Could not update reminder.');
    }
  };

  const handleSnoozeReminder = async (id: string, hours: number) => {
    if (!session?.user) return;
    const target = data.reminders.find((r) => r.id === id);
    if (!target) return;

    const base = Math.max(Date.now(), new Date(target.remindAt).getTime() || Date.now());
    const next = new Date(base + hours * 3600_000);
    const pad = (n: number) => String(n).padStart(2, '0');
    const nextIso = `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}T${pad(next.getHours())}:${pad(next.getMinutes())}`;

    setData((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === id ? { ...r, remindAt: nextIso, notified: false } : r
      ),
    }));

    try {
      await dbUpdateReminder(session.user.id, id, { remindAt: nextIso, notified: false });
      setToastMessage(`Snoozed reminder by ${hours}h`);
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Could not snooze reminder.');
    }
  };

  const handleDeleteReminder = async (id: string) => {
    if (!session?.user) return;
    try {
      await dbDeleteReminder(session.user.id, id);
      setData((prev) => ({
        ...prev,
        reminders: prev.reminders.filter((r) => r.id !== id),
      }));
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Could not delete reminder.');
    }
  };

  // Export & Import JSON backup synced to Supabase
  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scholardesk-backup-${toDateInputString(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setToastMessage('Exported your semester backup.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !session?.user) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AcademicData;
        if (parsed && Array.isArray(parsed.courses) && Array.isArray(parsed.assignments)) {
          setToastMessage('Importing backup into your account...');
          await importAcademicBackup(session.user.id, parsed);
          await loadWorkspace(session);
          setToastMessage('Imported backup into your Supabase account.');
        } else {
          setToastMessage('Invalid backup file format.');
        }
      } catch {
        setToastMessage('Could not import JSON backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const pendingAssignmentsCount = useMemo(
    () => data.assignments.filter((a) => !a.completed).length,
    [data.assignments]
  );
  const activeRemindersCount = useMemo(
    () => data.reminders.filter((r) => !r.completed).length,
    [data.reminders]
  );

  // Auth loading state
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500 dark:bg-slate-950 dark:text-slate-400">
        Loading ScholarDesk...
      </div>
    );
  }

  // Show Authentication UI when logged out or resetting password
  if (!session || authMode === 'reset') {
    return (
      <AuthView
        mode={authMode}
        onModeChange={setAuthMode}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        onPasswordResetComplete={() => {
          if (window.location.hash) {
            window.history.replaceState(null, '', window.location.pathname);
          }
          setAuthMode('login');
        }}
      />
    );
  }

  const currentSectionLabel = NAV_ITEMS.find((n) => n.key === activeSection)?.label ?? 'Overview';
  const formattedToday = new Date(nowMs).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const navigateTo = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5 dark:border-slate-800">
          <GraduationCap className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100">
            ScholarDesk
          </span>
        </div>

        <nav className="space-y-1 px-3 py-4" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.key;
            const count =
              item.key === 'assignments'
                ? pendingAssignmentsCount
                : item.key === 'reminders'
                  ? activeRemindersCount
                  : null;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigateTo(item.key)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {count !== null && count > 0 && (
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-slate-200 p-4 dark:border-slate-800">
        {/* Logged-in Student Profile Summary */}
        <button
          type="button"
          onClick={() => setProfileModalOpen(true)}
          className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-left transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:bg-slate-800"
        >
          <UserCircle className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
              {profile?.studentName ?? data.studentName}
            </div>
            <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {profile?.email ?? session.user.email}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setCoursesModalOpen(true)}
          className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <BookOpen className="h-3.5 w-3.5 text-slate-500" />
          <span>Courses ({data.courses.length})</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            aria-label="Toggle color theme"
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{darkMode ? 'Light' : 'Dark'}</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Log Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-64 bg-white shadow-xl dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 truncate text-sm">
              <span className="font-medium text-slate-500 dark:text-slate-400">
                {data.semesterLabel}
              </span>
              <span className="text-slate-300 dark:text-slate-700">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {currentSectionLabel}
              </span>
              <span className="hidden text-slate-400 sm:inline dark:text-slate-500">
                · {formattedToday}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCoursesModalOpen(true)}
            className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            Manage Courses
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {workspaceError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              <p className="font-semibold">Unable to load your account data</p>
              <p className="mt-1 text-xs">{workspaceError}</p>
              <button
                type="button"
                onClick={() => session && void loadWorkspace(session)}
                className="mt-4 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700"
              >
                Retry
              </button>
            </div>
          ) : workspaceLoading ? (
            <div className="space-y-4">
              <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                  />
                ))}
              </div>
              <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
            </div>
          ) : (
            <>
              {activeSection === 'overview' && (
                <OverviewView
                  data={data}
                  nowMs={nowMs}
                  onNavigate={navigateTo}
                  onToggleAssignment={handleToggleAssignment}
                  onToggleReminder={handleToggleReminder}
                  onLogAttendance={handleLogAttendance}
                />
              )}
              {activeSection === 'timetable' && (
                <TimetableView
                  courses={data.courses}
                  entries={data.timetable}
                  onSaveEntry={handleSaveTimetable}
                  onDeleteEntry={handleDeleteTimetable}
                  onOpenCourses={() => setCoursesModalOpen(true)}
                />
              )}
              {activeSection === 'assignments' && (
                <AssignmentsView
                  courses={data.courses}
                  assignments={data.assignments}
                  onToggleComplete={handleToggleAssignment}
                  onSaveAssignment={handleSaveAssignment}
                  onDeleteAssignment={handleDeleteAssignment}
                />
              )}
              {activeSection === 'exams' && (
                <ExamsView
                  courses={data.courses}
                  exams={data.exams}
                  nowMs={nowMs}
                  onSaveExam={handleSaveExam}
                  onDeleteExam={handleDeleteExam}
                  onToggleTopic={handleToggleExamTopic}
                  onAddTopic={handleAddExamTopic}
                />
              )}
              {activeSection === 'attendance' && (
                <AttendanceView
                  courses={data.courses}
                  attendance={data.attendance}
                  onLogAttendance={handleLogAttendance}
                  onUpdateAttendance={handleUpdateAttendance}
                />
              )}
              {activeSection === 'reminders' && (
                <RemindersView
                  courses={data.courses}
                  reminders={data.reminders}
                  nowMs={nowMs}
                  notificationPermission={notificationPermission}
                  onRequestNotifications={requestNotifications}
                  onAddReminder={handleAddReminder}
                  onToggleReminder={handleToggleReminder}
                  onSnoozeReminder={handleSnoozeReminder}
                  onDeleteReminder={handleDeleteReminder}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Manage Courses Modal */}
      <CoursesModal
        open={coursesModalOpen}
        onClose={() => setCoursesModalOpen(false)}
        courses={data.courses}
        onAddCourse={handleAddCourse}
        onDeleteCourse={handleDeleteCourse}
      />

      {/* Edit Student Profile Modal */}
      <ProfileModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        profile={profile}
        onSaveProfile={handleSaveProfile}
      />

      {/* Non-intrusive Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-900 px-4 py-3 text-sm text-white shadow-lg dark:border-slate-700 dark:bg-slate-800"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss message"
            className="text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
