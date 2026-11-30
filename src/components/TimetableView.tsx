import React, { useMemo, useState } from 'react';
import { Calendar, Clock, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { Course, DAYS_OF_WEEK, DayOfWeek, TimetableEntry } from '../types/academic';
import { formatTime12h, getCurrentDayOfWeek } from '../utils/academicMath';
import { Modal } from './Modal';

interface TimetableViewProps {
  courses: Course[];
  entries: TimetableEntry[];
  onSaveEntry: (entry: Omit<TimetableEntry, 'id'>, existingId?: string) => void;
  onDeleteEntry: (id: string) => void;
  onOpenCourses: () => void;
}

const SESSION_TYPES: TimetableEntry['sessionType'][] = ['Lecture', 'Lab', 'Tutorial', 'Seminar'];

export function TimetableView({
  courses,
  entries,
  onSaveEntry,
  onDeleteEntry,
  onOpenCourses,
}: TimetableViewProps) {
  const today = getCurrentDayOfWeek();
  const [selectedDay, setSelectedDay] = useState<DayOfWeek | 'All'>('All');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimetableEntry | null>(null);

  const [formCourseId, setFormCourseId] = useState(courses[0]?.id ?? '');
  const [formDay, setFormDay] = useState<DayOfWeek>(today);
  const [formStart, setFormStart] = useState('09:00');
  const [formEnd, setFormEnd] = useState('10:30');
  const [formRoom, setFormRoom] = useState('');
  const [formType, setFormType] = useState<TimetableEntry['sessionType']>('Lecture');

  const courseMap = useMemo(() => {
    const m = new Map<string, Course>();
    courses.forEach((c) => m.set(c.id, c));
    return m;
  }, [courses]);

  const openAddModal = (defaultDay?: DayOfWeek) => {
    setEditingEntry(null);
    setFormCourseId(courses[0]?.id ?? '');
    setFormDay(defaultDay ?? today);
    setFormStart('09:00');
    setFormEnd('10:30');
    setFormRoom('');
    setFormType('Lecture');
    setModalOpen(true);
  };

  const openEditModal = (entry: TimetableEntry) => {
    setEditingEntry(entry);
    setFormCourseId(entry.courseId);
    setFormDay(entry.day);
    setFormStart(entry.startTime);
    setFormEnd(entry.endTime);
    setFormRoom(entry.room);
    setFormType(entry.sessionType);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCourseId) return;
    onSaveEntry(
      {
        courseId: formCourseId,
        day: formDay,
        startTime: formStart,
        endTime: formEnd,
        room: formRoom.trim() || 'TBA',
        sessionType: formType,
      },
      editingEntry?.id
    );
    setModalOpen(false);
  };

  const visibleDays = selectedDay === 'All' ? DAYS_OF_WEEK : [selectedDay];

  const filteredEntries = useMemo(() => {
    return entries.filter((item) => courseFilter === 'all' || item.courseId === courseFilter);
  }, [entries, courseFilter]);

  const totalWeeklyHours = useMemo(() => {
    return filteredEntries.reduce((acc, item) => {
      const [sh, sm] = item.startTime.split(':').map(Number);
      const [eh, em] = item.endTime.split(':').map(Number);
      const mins = Math.max(0, eh * 60 + em - (sh * 60 + sm));
      return acc + mins / 60;
    }, 0);
  }, [filteredEntries]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Weekly Timetable
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
              {filteredEntries.length}
            </span>{' '}
            scheduled sessions <span aria-hidden="true">·</span>{' '}
            <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
              {totalWeeklyHours.toFixed(1)}h
            </span>{' '}
            weekly class load
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by course"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => openAddModal()}
            disabled={courses.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Class
          </button>
        </div>
      </div>

      {/* Day filter segmented control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setSelectedDay('All')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedDay === 'All'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Full Week
          </button>
          {DAYS_OF_WEEK.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedDay === day
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {day}
              {day === today ? ' (Today)' : ''}
            </button>
          ))}
        </div>

        {courses.length === 0 && (
          <button
            type="button"
            onClick={onOpenCourses}
            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            Add a course first to build your timetable
          </button>
        )}
      </div>

      {/* Timetable Grid */}
      <div
        className={`grid gap-4 ${
          selectedDay === 'All'
            ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
            : 'grid-cols-1'
        }`}
      >
        {visibleDays.map((day) => {
          const dayItems = filteredEntries
            .filter((item) => item.day === day)
            .sort((a, b) => a.startTime.localeCompare(b.startTime));
          const isToday = day === today;

          return (
            <section
              key={day}
              className={`flex flex-col rounded-xl border bg-white dark:bg-slate-900 ${
                isToday
                  ? 'border-blue-300 dark:border-blue-800/80'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {day}
                  </h2>
                  {isToday && (
                    <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                      <span aria-hidden="true">·</span> Today
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {dayItems.length} {dayItems.length === 1 ? 'class' : 'classes'}
                  </span>
                  <button
                    type="button"
                    onClick={() => openAddModal(day)}
                    disabled={courses.length === 0}
                    aria-label={`Add class on ${day}`}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {dayItems.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center px-4 py-8 text-center">
                  <Calendar className="h-5 w-5 text-slate-300 dark:text-slate-700" />
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    No classes scheduled for {day}.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {dayItems.map((item) => {
                    const course = courseMap.get(item.courseId);
                    return (
                      <div
                        key={item.id}
                        className="group flex items-start justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span
                              className="inline-block h-2 w-2 shrink-0 rounded-xs"
                              style={{ backgroundColor: course?.accentHex ?? '#2563EB' }}
                            />
                            <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                              {course?.code ?? 'COURSE'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{item.sessionType}</span>
                          </div>

                          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {course?.name ?? 'Removed Course'}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="h-3.5 w-3.5 text-slate-400" />
                              {formatTime12h(item.startTime)} – {formatTime12h(item.endTime)}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-slate-400" />
                              {item.room}
                            </span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label="Edit class"
                            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteEntry(item.id)}
                            aria-label="Delete class"
                            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Add / Edit Class Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEntry ? 'Edit Class Session' : 'Add Class Session'}
        subtitle="Set the day, time slot, and classroom location."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Course
            </label>
            <select
              required
              value={formCourseId}
              onChange={(e) => setFormCourseId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Day of Week
              </label>
              <select
                value={formDay}
                onChange={(e) => setFormDay(e.target.value as DayOfWeek)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {DAYS_OF_WEEK.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Session Type
              </label>
              <select
                value={formType}
                onChange={(e) => setFormType(e.target.value as TimetableEntry['sessionType'])}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {SESSION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Start Time
              </label>
              <input
                type="time"
                required
                value={formStart}
                onChange={(e) => setFormStart(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                End Time
              </label>
              <input
                type="time"
                required
                value={formEnd}
                onChange={(e) => setFormEnd(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Room / Location
            </label>
            <input
              type="text"
              value={formRoom}
              onChange={(e) => setFormRoom(e.target.value)}
              placeholder="e.g. Hall B-204 or Online"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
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
              {editingEntry ? 'Save Changes' : 'Add to Timetable'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
