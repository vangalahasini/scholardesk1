import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Assignment, Course, PriorityLevel } from '../types/academic';
import {
  addDaysToToday,
  formatDateShort,
  formatTime12h,
  getDueStatus,
} from '../utils/academicMath';
import { Modal } from './Modal';

interface AssignmentsViewProps {
  courses: Course[];
  assignments: Assignment[];
  onToggleComplete: (id: string) => void;
  onSaveAssignment: (data: Omit<Assignment, 'id' | 'createdAt' | 'completed'>, existingId?: string) => void;
  onDeleteAssignment: (id: string) => void;
}

type StatusFilter = 'all' | 'pending' | 'soon' | 'overdue' | 'completed';
type SortMode = 'due' | 'priority';

const PRIORITY_RANK: Record<PriorityLevel, number> = { High: 0, Medium: 1, Low: 2 };

export function AssignmentsView({
  courses,
  assignments,
  onToggleComplete,
  onSaveAssignment,
  onDeleteAssignment,
}: AssignmentsViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [sortMode, setSortMode] = useState<SortMode>('due');
  const [searchQuery, setSearchQuery] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Assignment | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCourseId, setFormCourseId] = useState(courses[0]?.id ?? '');
  const [formDueDate, setFormDueDate] = useState(addDaysToToday(2));
  const [formDueTime, setFormDueTime] = useState('23:59');
  const [formPriority, setFormPriority] = useState<PriorityLevel>('Medium');
  const [formNotes, setFormNotes] = useState('');

  const courseMap = useMemo(() => {
    const m = new Map<string, Course>();
    courses.forEach((c) => m.set(c.id, c));
    return m;
  }, [courses]);

  const counts = useMemo(() => {
    let pending = 0;
    let soon = 0;
    let overdue = 0;
    let completed = 0;
    assignments.forEach((a) => {
      const status = getDueStatus(a.dueDate, a.dueTime, a.completed);
      if (a.completed) completed += 1;
      else pending += 1;
      if (status.urgency === 'soon') soon += 1;
      if (status.urgency === 'overdue') overdue += 1;
    });
    return { all: assignments.length, pending, soon, overdue, completed };
  }, [assignments]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assignments
      .filter((a) => {
        if (courseFilter !== 'all' && a.courseId !== courseFilter) return false;
        if (q && !a.title.toLowerCase().includes(q) && !a.notes.toLowerCase().includes(q)) {
          return false;
        }
        const status = getDueStatus(a.dueDate, a.dueTime, a.completed);
        if (statusFilter === 'pending') return !a.completed;
        if (statusFilter === 'completed') return a.completed;
        if (statusFilter === 'soon') return !a.completed && status.urgency === 'soon';
        if (statusFilter === 'overdue') return !a.completed && status.urgency === 'overdue';
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (sortMode === 'priority') {
          const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
          if (pDiff !== 0) return pDiff;
        }
        return `${a.dueDate}T${a.dueTime}`.localeCompare(`${b.dueDate}T${b.dueTime}`);
      });
  }, [assignments, courseFilter, searchQuery, statusFilter, sortMode]);

  const openAddModal = () => {
    setEditingItem(null);
    setFormTitle('');
    setFormCourseId(courses[0]?.id ?? '');
    setFormDueDate(addDaysToToday(2));
    setFormDueTime('23:59');
    setFormPriority('Medium');
    setFormNotes('');
    setModalOpen(true);
  };

  const openEditModal = (item: Assignment) => {
    setEditingItem(item);
    setFormTitle(item.title);
    setFormCourseId(item.courseId);
    setFormDueDate(item.dueDate);
    setFormDueTime(item.dueTime);
    setFormPriority(item.priority);
    setFormNotes(item.notes);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formCourseId) return;
    onSaveAssignment(
      {
        title: formTitle.trim(),
        courseId: formCourseId,
        dueDate: formDueDate,
        dueTime: formDueTime,
        priority: formPriority,
        notes: formNotes.trim(),
      },
      editingItem?.id
    );
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Assignments & Due Dates
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
              {counts.pending}
            </span>{' '}
            pending <span aria-hidden="true">·</span>{' '}
            <span className="tabular-nums font-medium text-amber-600 dark:text-amber-400">
              {counts.soon}
            </span>{' '}
            due soon <span aria-hidden="true">·</span>{' '}
            <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
              {counts.completed}
            </span>{' '}
            completed
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          disabled={courses.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          New Assignment
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              { key: 'all', label: `All (${counts.all})` },
              { key: 'pending', label: `Pending (${counts.pending})` },
              { key: 'soon', label: `Due Soon (${counts.soon})` },
              { key: 'overdue', label: `Overdue (${counts.overdue})` },
              { key: 'completed', label: `Completed (${counts.completed})` },
            ] as { key: StatusFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab.key
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-56 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search assignments..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            aria-label="Filter by course"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort assignments"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="due">Sort: Due Date</option>
            <option value="priority">Sort: Priority</option>
          </select>
        </div>
      </div>

      {/* Assignments Table / List */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {filteredList.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <ClipboardList className="h-7 w-7 text-slate-300 dark:text-slate-700" />
            <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
              No matching assignments
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Adjust your filters or create a new assignment to stay ahead of deadlines.
            </p>
            {courses.length > 0 && (
              <button
                type="button"
                onClick={openAddModal}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Plus className="h-3.5 w-3.5" />
                Add First Assignment
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredList.map((item) => {
              const course = courseMap.get(item.courseId);
              const due = getDueStatus(item.dueDate, item.dueTime, item.completed);
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-slate-800/30"
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => onToggleComplete(item.id)}
                      aria-label={item.completed ? 'Mark as pending' : 'Mark as completed'}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                        item.completed
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white hover:border-blue-600 dark:border-slate-600 dark:bg-slate-950'
                      }`}
                    >
                      {item.completed && <Check className="h-3.5 w-3.5" />}
                    </button>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className="inline-block h-2 w-2 shrink-0 rounded-xs"
                          style={{ backgroundColor: course?.accentHex ?? '#2563EB' }}
                        />
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {course?.code ?? 'COURSE'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.priority} priority</span>
                      </div>

                      <p
                        className={`text-sm font-medium ${
                          item.completed
                            ? 'text-slate-400 line-through dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {item.title}
                      </p>

                      {item.notes && (
                        <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                          {item.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-4 pl-8 sm:justify-end sm:pl-0">
                    <div className="text-left sm:text-right">
                      <div
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          due.urgency === 'overdue'
                            ? 'text-red-600 dark:text-red-400'
                            : due.urgency === 'soon'
                              ? 'text-amber-600 dark:text-amber-400'
                              : due.urgency === 'done'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {due.urgency === 'overdue' && <AlertCircle className="h-3.5 w-3.5" />}
                        {due.urgency === 'soon' && <Clock className="h-3.5 w-3.5" />}
                        {due.urgency === 'done' && <CheckCircle2 className="h-3.5 w-3.5" />}
                        <span>{due.label}</span>
                      </div>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {formatDateShort(item.dueDate)} · {formatTime12h(item.dueTime)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label="Edit assignment"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAssignment(item.id)}
                        aria-label="Delete assignment"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Assignment Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'Edit Assignment' : 'New Assignment'}
        subtitle="Track submissions with due date, time, and priority."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Assignment Title
            </label>
            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g. Lab Report 3: Binary Search Trees"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Priority
              </label>
              <select
                value={formPriority}
                onChange={(e) => setFormPriority(e.target.value as PriorityLevel)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Due Date
              </label>
              <input
                type="date"
                required
                value={formDueDate}
                onChange={(e) => setFormDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Due Time
              </label>
              <input
                type="time"
                required
                value={formDueTime}
                onChange={(e) => setFormDueTime(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Notes / Submission Instructions
            </label>
            <textarea
              rows={3}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Optional rubric notes or portal link details..."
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
              {editingItem ? 'Save Changes' : 'Add Assignment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
