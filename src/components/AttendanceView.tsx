import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { AttendanceRecord, Course } from '../types/academic';
import { calculateAttendanceMetrics } from '../utils/academicMath';

interface AttendanceViewProps {
  courses: Course[];
  attendance: AttendanceRecord[];
  onLogAttendance: (courseId: string, attendedDelta: number, totalDelta: number) => void;
  onUpdateAttendance: (courseId: string, attended: number, total: number, targetPercent: number) => void;
}

export function AttendanceView({
  courses,
  attendance,
  onLogAttendance,
  onUpdateAttendance,
}: AttendanceViewProps) {
  // Interactive standalone What-If Calculator state
  const [simAttended, setSimAttended] = useState(18);
  const [simTotal, setSimTotal] = useState(25);
  const [simTarget, setSimTarget] = useState(75);
  const [simFutureAttend, setSimFutureAttend] = useState(0);
  const [simFutureMiss, setSimFutureMiss] = useState(0);

  const courseMap = useMemo(() => {
    const m = new Map<string, Course>();
    courses.forEach((c) => m.set(c.id, c));
    return m;
  }, [courses]);

  const records = useMemo(() => {
    return courses.map((course) => {
      const found = attendance.find((a) => a.courseId === course.id);
      return (
        found ?? {
          courseId: course.id,
          attended: 0,
          total: 0,
          targetPercent: 75,
        }
      );
    });
  }, [courses, attendance]);

  const aggregate = useMemo(() => {
    const totalAttended = records.reduce((s, r) => s + r.attended, 0);
    const totalClasses = records.reduce((s, r) => s + r.total, 0);
    const pct = totalClasses > 0 ? (totalAttended / totalClasses) * 100 : 100;
    const belowCount = records.filter(
      (r) => calculateAttendanceMetrics(r.attended, r.total, r.targetPercent).status === 'below'
    ).length;
    return { totalAttended, totalClasses, pct, belowCount };
  }, [records]);

  const baseSimInsight = calculateAttendanceMetrics(simAttended, simTotal, simTarget);
  const projectedAttended = Math.max(0, simAttended + simFutureAttend);
  const projectedTotal = Math.max(projectedAttended, simTotal + simFutureAttend + simFutureMiss);
  const projectedSimInsight = calculateAttendanceMetrics(projectedAttended, projectedTotal, simTarget);

  const loadCourseIntoCalculator = (rec: AttendanceRecord) => {
    setSimAttended(rec.attended);
    setSimTotal(rec.total);
    setSimTarget(rec.targetPercent);
    setSimFutureAttend(0);
    setSimFutureMiss(0);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Attendance Percentage Calculator
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Overall attendance:{' '}
            <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {aggregate.pct.toFixed(1)}%
            </span>{' '}
            ({aggregate.totalAttended}/{aggregate.totalClasses} classes){' '}
            <span aria-hidden="true">·</span>{' '}
            {aggregate.belowCount === 0 ? (
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                All courses meeting target
              </span>
            ) : (
              <span className="font-medium text-red-600 dark:text-red-400">
                {aggregate.belowCount} {aggregate.belowCount === 1 ? 'course' : 'courses'} below threshold
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Course-by-course tracker */}
        <div className="space-y-4 xl:col-span-2">
          {records.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Add courses to start tracking attendance percentages.
              </p>
            </div>
          ) : (
            records.map((rec) => {
              const course = courseMap.get(rec.courseId);
              if (!course) return null;
              const insight = calculateAttendanceMetrics(rec.attended, rec.total, rec.targetPercent);

              const barColor =
                insight.status === 'below'
                  ? 'bg-red-600'
                  : insight.status === 'borderline'
                    ? 'bg-amber-500'
                    : 'bg-emerald-600';

              const statusTextColor =
                insight.status === 'below'
                  ? 'text-red-600 dark:text-red-400'
                  : insight.status === 'borderline'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400';

              return (
                <section
                  key={rec.courseId}
                  className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className="inline-block h-2 w-2 shrink-0 rounded-xs"
                          style={{ backgroundColor: course.accentHex }}
                        />
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {course.code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Target {rec.targetPercent}%</span>
                      </div>
                      <h2 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                        {course.name}
                      </h2>
                    </div>

                    <div className="text-right">
                      <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {insight.percentage.toFixed(1)}%
                      </div>
                      <div className={`mt-0.5 inline-flex items-center gap-1 text-xs font-medium ${statusTextColor}`}>
                        {insight.status === 'below' ? (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>{insight.statusLabel}</span>
                      </div>
                    </div>
                  </div>

                  {/* Progress bar with target marker */}
                  <div className="relative mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.min(100, insight.percentage)}%` }}
                    />
                  </div>

                  <p className="mt-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                    {insight.actionSummary}
                  </p>

                  {/* Controls row */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onLogAttendance(rec.courseId, 1, 1)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Present
                      </button>
                      <button
                        type="button"
                        onClick={() => onLogAttendance(rec.courseId, 0, 1)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                      >
                        <Minus className="h-3.5 w-3.5" />
                        Absent
                      </button>
                      <button
                        type="button"
                        onClick={() => loadCourseIntoCalculator(rec)}
                        className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40 whitespace-nowrap shrink-0"
                      >
                        Test in Calculator
                      </button>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <label className="flex items-center gap-1.5">
                        <span>Attended</span>
                        <input
                          type="number"
                          min={0}
                          max={rec.total}
                          value={rec.attended}
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(rec.total, Number(e.target.value) || 0));
                            onUpdateAttendance(rec.courseId, val, rec.total, rec.targetPercent);
                          }}
                          className="w-16 rounded-md border border-slate-200 bg-white px-2 py-1 text-center font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                      </label>
                      <span>/</span>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          value={rec.total}
                          onChange={(e) => {
                            const nextTotal = Math.max(0, Number(e.target.value) || 0);
                            const nextAttended = Math.min(rec.attended, nextTotal);
                            onUpdateAttendance(rec.courseId, nextAttended, nextTotal, rec.targetPercent);
                          }}
                          className="w-16 rounded-md border border-slate-200 bg-white px-2 py-1 text-center font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                        <span>Total</span>
                      </label>
                      <label className="ml-1 flex items-center gap-1">
                        <span>Req%</span>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={rec.targetPercent}
                          onChange={(e) => {
                            const nextTarget = Math.max(1, Math.min(100, Number(e.target.value) || 75));
                            onUpdateAttendance(rec.courseId, rec.attended, rec.total, nextTarget);
                          }}
                          className="w-14 rounded-md border border-slate-200 bg-white px-2 py-1 text-center font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                      </label>
                    </div>
                  </div>
                </section>
              );
            })
          )}
        </div>

        {/* Interactive What-If Calculator Panel */}
        <aside className="h-fit rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                What-If Calculator
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setSimAttended(18);
                setSimTotal(25);
                setSimTarget(75);
                setSimFutureAttend(0);
                setSimFutureMiss(0);
              }}
              aria-label="Reset calculator"
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>

          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Attended
                </label>
                <input
                  type="number"
                  min={0}
                  max={simTotal}
                  value={simAttended}
                  onChange={(e) => setSimAttended(Math.max(0, Math.min(simTotal, Number(e.target.value) || 0)))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Total
                </label>
                <input
                  type="number"
                  min={0}
                  value={simTotal}
                  onChange={(e) => {
                    const t = Math.max(0, Number(e.target.value) || 0);
                    setSimTotal(t);
                    if (simAttended > t) setSimAttended(t);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Target %
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={simTarget}
                  onChange={(e) => setSimTarget(Math.max(1, Math.min(100, Number(e.target.value) || 75)))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <p className="mb-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                Simulate Upcoming Classes
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
                    Attend next
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={simFutureAttend}
                    onChange={(e) => setSimFutureAttend(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
                    Miss next
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={simFutureMiss}
                    onChange={(e) => setSimFutureMiss(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            {/* Result Summary */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400">Current</span>
                <span className="font-mono text-sm font-medium tabular-nums text-slate-700 dark:text-slate-300">
                  {baseSimInsight.percentage.toFixed(1)}% ({simAttended}/{simTotal})
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between border-t border-slate-200 pt-2 dark:border-slate-800">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Projected
                </span>
                <span
                  className={`font-mono text-2xl font-semibold tabular-nums ${
                    projectedSimInsight.status === 'below'
                      ? 'text-red-600 dark:text-red-400'
                      : projectedSimInsight.status === 'borderline'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {projectedSimInsight.percentage.toFixed(1)}%
                </span>
              </div>
              <p className="mt-1 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {projectedAttended}/{projectedTotal} classes
              </p>
              <p className="mt-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {projectedSimInsight.actionSummary}
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
