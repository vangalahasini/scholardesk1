import React, { useMemo, useState } from 'react';
import { Bell, BellRing, Check, Clock, Plus, Trash2 } from 'lucide-react';
import { Course, Reminder } from '../types/academic';
import { addDaysToToday } from '../utils/academicMath';
import { Modal } from './Modal';

interface RemindersViewProps {
  courses: Course[];
  reminders: Reminder[];
  nowMs: number;
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotifications: () => void;
  onAddReminder: (data: Omit<Reminder, 'id' | 'completed'>) => void;
  onToggleReminder: (id: string) => void;
  onSnoozeReminder: (id: string, hours: number) => void;
  onDeleteReminder: (id: string) => void;
}

const CATEGORIES: Reminder['category'][] = ['Study', 'Submission', 'Exam Prep', 'Admin'];

export function RemindersView({
  courses,
  reminders,
  nowMs,
  notificationPermission,
  onRequestNotifications,
  onAddReminder,
  onToggleReminder,
  onSnoozeReminder,
  onDeleteReminder,
}: RemindersViewProps) {
  const [filter, setFilter] = useState<'active' | 'completed'>('active');
  const [modalOpen, setModalOpen] = useState(false);

  const [formTitle, setFormTitle] = useState('');
  const [formCourseId, setFormCourseId] = useState('');
  const [formDateTime, setFormDateTime] = useState(`${addDaysToToday(0)}T18:00`);
  const [formCategory, setFormCategory] = useState<Reminder['category']>('Study');

  const courseMap = useMemo(() => {
    const m = new Map<string, Course>();
    courses.forEach((c) => m.set(c.id, c));
    return m;
  }, [courses]);

  const sortedReminders = useMemo(() => {
    return reminders
      .filter((r) => (filter === 'active' ? !r.completed : r.completed))
      .sort((a, b) => a.remindAt.localeCompare(b.remindAt));
  }, [reminders, filter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formDateTime) return;
    onAddReminder({
      title: formTitle.trim(),
      courseId: formCourseId || undefined,
      remindAt: formDateTime,
      category: formCategory,
    });
    setFormTitle('');
    setFormCourseId('');
    setModalOpen(false);
  };

  const formatRemindTime = (iso: string) => {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Academic Reminders
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Schedule study blocks, submission alerts, and administrative checklists.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {notificationPermission !== 'unsupported' && notificationPermission !== 'granted' && (
            <button
              type="button"
              onClick={onRequestNotifications}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <BellRing className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              Enable Browser Alerts
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setFormDateTime(`${addDaysToToday(0)}T18:00`);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Reminder
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setFilter('active')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              filter === 'active'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Active ({reminders.filter((r) => !r.completed).length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('completed')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              filter === 'completed'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Completed ({reminders.filter((r) => r.completed).length})
          </button>
        </div>

        {notificationPermission === 'granted' && (
          <span className="text-xs text-emerald-600 dark:text-emerald-400">
            Browser notifications active
          </span>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {sortedReminders.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <Bell className="h-7 w-7 text-slate-300 dark:text-slate-700" />
            <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
              {filter === 'active' ? 'No active reminders' : 'No completed reminders'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {filter === 'active'
                ? 'Create a reminder to get timely nudges for study sessions or deadlines.'
                : 'Checked reminders will appear here.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {sortedReminders.map((rem) => {
              const course = rem.courseId ? courseMap.get(rem.courseId) : undefined;
              const triggerMs = new Date(rem.remindAt).getTime();
              const isDueNow = !rem.completed && !Number.isNaN(triggerMs) && triggerMs <= nowMs;

              return (
                <div
                  key={rem.id}
                  className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-slate-800/30"
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => onToggleReminder(rem.id)}
                      aria-label={rem.completed ? 'Mark reminder active' : 'Mark reminder done'}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                        rem.completed
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white hover:border-blue-600 dark:border-slate-600 dark:bg-slate-950'
                      }`}
                    >
                      {rem.completed && <Check className="h-3.5 w-3.5" />}
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{rem.category}</span>
                        {course && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                              {course.code}
                            </span>
                          </>
                        )}
                        {isDueNow && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-amber-600 dark:text-amber-400">
                              Reminder due
                            </span>
                          </>
                        )}
                      </div>
                      <p
                        className={`mt-0.5 text-sm font-medium ${
                          rem.completed
                            ? 'text-slate-400 line-through dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {rem.title}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 pl-8 sm:justify-end sm:pl-0">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      {formatRemindTime(rem.remindAt)}
                    </span>

                    {!rem.completed && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSnoozeReminder(rem.id, 1)}
                          className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          +1h
                        </button>
                        <button
                          type="button"
                          onClick={() => onSnoozeReminder(rem.id, 24)}
                          className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          +1d
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteReminder(rem.id)}
                      aria-label="Delete reminder"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Reminder"
        subtitle="Set a date and time for an in-app and browser alert."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Reminder Message
            </label>
            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g. Review Database Indexing chapter before lab"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Category
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as Reminder['category'])}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Course (Optional)
              </label>
              <select
                value={formCourseId}
                onChange={(e) => setFormCourseId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="">General / No Course</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Date & Time
            </label>
            <input
              type="datetime-local"
              required
              value={formDateTime}
              onChange={(e) => setFormDateTime(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Save Reminder
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
