import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Calendar,
  Check,
  Clock,
  MapPin,
  Plus,
} from 'lucide-react';
import {
  AcademicData,
  Course,
  NavSection,
} from '../types/academic';
import {
  calculateAttendanceMetrics,
  formatDateShort,
  formatTime12h,
  getCurrentDayOfWeek,
  getDueStatus,
  getTimeRemaining,
} from '../utils/academicMath';

interface OverviewViewProps {
  data: AcademicData;
  nowMs: number;
  onNavigate: (section: NavSection) => void;
  onToggleAssignment: (id: string) => void;
  onToggleReminder: (id: string) => void;
  onLogAttendance: (courseId: string, attendedDelta: number, totalDelta: number) => void;
}

export function OverviewView({
  data,
  nowMs,
  onNavigate,
  onToggleAssignment,
  onToggleReminder,
  onLogAttendance,
}: OverviewViewProps) {
  const today = getCurrentDayOfWeek(new Date(nowMs));

  const courseMap = useMemo(() => {
    const m = new Map<string, Course>();
    data.courses.forEach((c) => m.set(c.id, c));
    return m;
  }, [data.courses]);

  const todaysClasses = useMemo(() => {
    return data.timetable
      .filter((t) => t.day === today)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [data.timetable, today]);

  const pendingAssignments = useMemo(() => {
    return data.assignments
      .filter((a) => !a.completed)
      .sort((a, b) => `${a.dueDate}T${a.dueTime}`.localeCompare(`${b.dueDate}T${b.dueTime}`));
  }, [data.assignments]);

  const upcomingExams = useMemo(() => {
    return [...data.exams]
      .filter((e) => !getTimeRemaining(e.examDate, e.examTime, nowMs).isPast)
      .sort((a, b) => `${a.examDate}T${a.examTime}`.localeCompare(`${b.examDate}T${b.examTime}`));
  }, [data.exams, nowMs]);

  const attendanceSummary = useMemo(() => {
    const records = data.courses.map((course) => {
      const rec = data.attendance.find((a) => a.courseId === course.id) ?? {
        courseId: course.id,
        attended: 0,
        total: 0,
        targetPercent: 75,
      };
      return { course, rec, insight: calculateAttendanceMetrics(rec.attended, rec.total, rec.targetPercent) };
    });
    const totalAttended = records.reduce((s, r) => s + r.rec.attended, 0);
    const totalClasses = records.reduce((s, r) => s + r.rec.total, 0);
    const overallPct = totalClasses > 0 ? (totalAttended / totalClasses) * 100 : 100;
    const atRisk = records.filter((r) => r.insight.status === 'below').length;
    return { records, overallPct, atRisk };
  }, [data.courses, data.attendance]);

  const activeReminders = useMemo(() => {
    return data.reminders
      .filter((r) => !r.completed)
      .sort((a, b) => a.remindAt.localeCompare(b.remindAt));
  }, [data.reminders]);

  const nextExam = upcomingExams[0];
  const nextExamCountdown = nextExam
    ? getTimeRemaining(nextExam.examDate, nextExam.examTime, nowMs)
    : null;

  return (
    <div className="space-y-6">
      {/* Page Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Academic Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {data.studentName} <span aria-hidden="true">·</span> {data.semesterLabel}{' '}
            <span aria-hidden="true">·</span> {data.courses.length} active courses
          </p>
        </div>
      </div>

      {/* 4-Column Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('timetable')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Classes ({today})
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {todaysClasses.length}
          </div>
          <div className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
            {todaysClasses[0]
              ? `Next: ${courseMap.get(todaysClasses[0].courseId)?.code ?? ''} at ${formatTime12h(todaysClasses[0].startTime)}`
              : 'No classes scheduled today'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('assignments')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pending Assignments
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {pendingAssignments.length}
          </div>
          <div className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
            {pendingAssignments[0]
              ? `${getDueStatus(pendingAssignments[0].dueDate, pendingAssignments[0].dueTime, false, nowMs).label} · ${courseMap.get(pendingAssignments[0].courseId)?.code ?? ''}`
              : 'All assignments completed'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('exams')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Next Exam
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {nextExamCountdown ? `${nextExamCountdown.days}d ${nextExamCountdown.hours}h` : '—'}
          </div>
          <div className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
            {nextExam
              ? `${courseMap.get(nextExam.courseId)?.code ?? ''} · ${nextExam.title}`
              : 'No upcoming exams'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Overall Attendance
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {attendanceSummary.overallPct.toFixed(1)}%
          </div>
          <div
            className={`mt-1 text-xs font-medium ${
              attendanceSummary.atRisk > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {attendanceSummary.atRisk > 0
              ? `${attendanceSummary.atRisk} ${attendanceSummary.atRisk === 1 ? 'course' : 'courses'} below target`
              : 'All courses on track'}
          </div>
        </button>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column (7 cols): Today's Schedule + Upcoming Assignments */}
        <div className="space-y-6 lg:col-span-7">
          {/* Today's Classes */}
          <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Schedule for {today}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('timetable')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                Full Timetable
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {todaysClasses.length === 0 ? (
              <div className="flex items-center gap-3 px-5 py-8 text-sm text-slate-500 dark:text-slate-400">
                <Calendar className="h-4 w-4 text-slate-400" />
                <span>No classes scheduled for {today}.</span>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {todaysClasses.map((cls) => {
                  const course = courseMap.get(cls.courseId);
                  return (
                    <div
                      key={cls.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span
                            className="inline-block h-2 w-2 rounded-xs"
                            style={{ backgroundColor: course?.accentHex ?? '#2563EB' }}
                          />
                          <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                            {course?.code}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{cls.sessionType}</span>
                        </div>
                        <p className="mt-0.5 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {course?.name}
                        </p>
                      </div>
                      <div className="text-right text-xs text-slate-500 dark:text-slate-400">
                        <div className="font-mono font-medium tabular-nums text-slate-700 dark:text-slate-300">
                          {formatTime12h(cls.startTime)} – {formatTime12h(cls.endTime)}
                        </div>
                        <div className="mt-0.5 inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {cls.room}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Upcoming Assignments */}
          <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Upcoming Assignments
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('assignments')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                Manage All
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {pendingAssignments.length === 0 ? (
              <div className="px-5 py-8 text-sm text-slate-500 dark:text-slate-400">
                You have no pending assignments. Nice work.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {pendingAssignments.slice(0, 5).map((asg) => {
                  const course = courseMap.get(asg.courseId);
                  const due = getDueStatus(asg.dueDate, asg.dueTime, asg.completed, nowMs);
                  return (
                    <div
                      key={asg.id}
                      className="flex items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <button
                          type="button"
                          onClick={() => onToggleAssignment(asg.id)}
                          aria-label={`Complete ${asg.title}`}
                          className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-slate-300 bg-white hover:border-blue-600 dark:border-slate-600 dark:bg-slate-950"
                        >
                          {asg.completed && <Check className="h-3 w-3" />}
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                              {course?.code}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{asg.priority}</span>
                          </div>
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {asg.title}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <div
                          className={`inline-flex items-center gap-1 text-xs font-medium ${
                            due.urgency === 'overdue'
                              ? 'text-red-600 dark:text-red-400'
                              : due.urgency === 'soon'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {due.urgency === 'overdue' && <AlertCircle className="h-3.5 w-3.5" />}
                          {due.urgency === 'soon' && <Clock className="h-3.5 w-3.5" />}
                          <span>{due.label}</span>
                        </div>
                        <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {formatDateShort(asg.dueDate)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column (5 cols): Exam Countdowns + Attendance Health + Active Reminders */}
        <div className="space-y-6 lg:col-span-5">
          {/* Exam Countdowns */}
          <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Exam Countdowns
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('exams')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                All Exams
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {upcomingExams.length === 0 ? (
              <div className="px-5 py-8 text-sm text-slate-500 dark:text-slate-400">
                No upcoming exams scheduled.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingExams.slice(0, 3).map((exam) => {
                  const course = courseMap.get(exam.courseId);
                  const cd = getTimeRemaining(exam.examDate, exam.examTime, nowMs);
                  return (
                    <div key={exam.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                      <div className="min-w-0">
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                            {course?.code}
                          </span>{' '}
                          <span aria-hidden="true">·</span> {formatDateShort(exam.examDate)}
                        </div>
                        <p className="mt-0.5 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {exam.title}
                        </p>
                      </div>
                      <div className="shrink-0 text-right font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {cd.days}d {String(cd.hours).padStart(2, '0')}h {String(cd.minutes).padStart(2, '0')}m
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Attendance Health Quick Logger */}
          <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Attendance Health
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('attendance')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                Calculator
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {attendanceSummary.records.length === 0 ? (
              <div className="px-5 py-8 text-sm text-slate-500 dark:text-slate-400">
                Add a course to start tracking attendance.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {attendanceSummary.records.map(({ course, rec, insight }) => (
                  <div key={course.id} className="px-5 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {course.code}
                        </span>{' '}
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          <span aria-hidden="true">·</span> {rec.attended}/{rec.total}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${
                            insight.status === 'below'
                              ? 'text-red-600 dark:text-red-400'
                              : insight.status === 'borderline'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {insight.percentage.toFixed(1)}%
                        </span>
                        <button
                          type="button"
                          onClick={() => onLogAttendance(course.id, 1, 1)}
                          title="Log Present"
                          aria-label={`Mark present for ${course.code}`}
                          className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 text-slate-600 hover:border-emerald-600 hover:text-emerald-600 dark:border-slate-700 dark:text-slate-300"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          insight.status === 'below'
                            ? 'bg-red-600'
                            : insight.status === 'borderline'
                              ? 'bg-amber-500'
                              : 'bg-emerald-600'
                        }`}
                        style={{ width: `${Math.min(100, insight.percentage)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Active Reminders */}
          <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Reminders
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('reminders')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                All Reminders
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {activeReminders.length === 0 ? (
              <div className="flex items-center gap-2 px-5 py-6 text-xs text-slate-500 dark:text-slate-400">
                <Bell className="h-4 w-4 text-slate-400" />
                <span>No active reminders.</span>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeReminders.slice(0, 4).map((rem) => (
                  <div key={rem.id} className="flex items-start gap-3 px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => onToggleReminder(rem.id)}
                      aria-label={`Complete reminder ${rem.title}`}
                      className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-slate-300 bg-white hover:border-blue-600 dark:border-slate-600 dark:bg-slate-950"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {rem.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {rem.category} <span aria-hidden="true">·</span>{' '}
                        <span className="font-mono tabular-nums">
                          {new Date(rem.remindAt).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
