import React, { useMemo, useState } from 'react';
import { CalendarClock, Check, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { Course, Exam, ExamTopic } from '../types/academic';
import {
  addDaysToToday,
  formatDateShort,
  formatTime12h,
  getTimeRemaining,
} from '../utils/academicMath';
import { Modal } from './Modal';

interface ExamsViewProps {
  courses: Course[];
  exams: Exam[];
  nowMs: number;
  onSaveExam: (data: Omit<Exam, 'id'>, existingId?: string) => void;
  onDeleteExam: (id: string) => void;
  onToggleTopic: (examId: string, topicId: string) => void;
  onAddTopic: (examId: string, label: string) => void;
}

export function ExamsView({
  courses,
  exams,
  nowMs,
  onSaveExam,
  onDeleteExam,
  onToggleTopic,
  onAddTopic,
}: ExamsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [newTopicDrafts, setNewTopicDrafts] = useState<Record<string, string>>({});

  const [formTitle, setFormTitle] = useState('');
  const [formCourseId, setFormCourseId] = useState(courses[0]?.id ?? '');
  const [formDate, setFormDate] = useState(addDaysToToday(10));
  const [formTime, setFormTime] = useState('09:30');
  const [formDuration, setFormDuration] = useState(120);
  const [formRoom, setFormRoom] = useState('');
  const [formTopicsText, setFormTopicsText] = useState('');

  const courseMap = useMemo(() => {
    const m = new Map<string, Course>();
    courses.forEach((c) => m.set(c.id, c));
    return m;
  }, [courses]);

  const sortedExams = useMemo(() => {
    return [...exams].sort((a, b) =>
      `${a.examDate}T${a.examTime}`.localeCompare(`${b.examDate}T${b.examTime}`)
    );
  }, [exams]);

  const openAddModal = () => {
    setEditingExam(null);
    setFormTitle('');
    setFormCourseId(courses[0]?.id ?? '');
    setFormDate(addDaysToToday(10));
    setFormTime('09:30');
    setFormDuration(120);
    setFormRoom('');
    setFormTopicsText('');
    setModalOpen(true);
  };

  const openEditModal = (exam: Exam) => {
    setEditingExam(exam);
    setFormTitle(exam.title);
    setFormCourseId(exam.courseId);
    setFormDate(exam.examDate);
    setFormTime(exam.examTime);
    setFormDuration(exam.durationMinutes);
    setFormRoom(exam.room);
    setFormTopicsText(exam.topics.map((t) => t.label).join('\n'));
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formCourseId) return;

    const existingTopicDone = new Map<string, boolean>();
    editingExam?.topics.forEach((t) => existingTopicDone.set(t.label.toLowerCase(), t.done));

    const parsedTopics: ExamTopic[] = formTopicsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((label, idx) => ({
        id: `top-${Date.now()}-${idx}`,
        label,
        done: existingTopicDone.get(label.toLowerCase()) ?? false,
      }));

    onSaveExam(
      {
        courseId: formCourseId,
        title: formTitle.trim(),
        examDate: formDate,
        examTime: formTime,
        durationMinutes: Number(formDuration) || 90,
        room: formRoom.trim() || 'TBA',
        topics: parsedTopics,
      },
      editingExam?.id
    );
    setModalOpen(false);
  };

  const handleAddInlineTopic = (examId: string) => {
    const draft = (newTopicDrafts[examId] ?? '').trim();
    if (!draft) return;
    onAddTopic(examId, draft);
    setNewTopicDrafts((prev) => ({ ...prev, [examId]: '' }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Exam Countdowns & Revision
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Live time remaining until each exam, paired with syllabus topic checklists.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          disabled={courses.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Exam
        </button>
      </div>

      {sortedExams.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
          <CalendarClock className="h-7 w-7 text-slate-300 dark:text-slate-700" />
          <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
            No exams scheduled
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Add your midterms or finals to track live countdowns and syllabus progress.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {sortedExams.map((exam) => {
            const course = courseMap.get(exam.courseId);
            const countdown = getTimeRemaining(exam.examDate, exam.examTime, nowMs);
            const doneCount = exam.topics.filter((t) => t.done).length;
            const totalTopics = exam.topics.length;
            const prepPercent = totalTopics > 0 ? Math.round((doneCount / totalTopics) * 100) : 0;

            return (
              <article
                key={exam.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className="inline-block h-2 w-2 shrink-0 rounded-xs"
                          style={{ backgroundColor: course?.accentHex ?? '#2563EB' }}
                        />
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {course?.code ?? 'EXAM'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{course?.name}</span>
                      </div>
                      <h2 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                        {exam.title}
                      </h2>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="tabular-nums">
                          {formatDateShort(exam.examDate)} · {formatTime12h(exam.examTime)} ({exam.durationMinutes} min)
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {exam.room}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(exam)}
                        aria-label="Edit exam"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteExam(exam.id)}
                        aria-label="Delete exam"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Live Countdown Strip */}
                  <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800/80 dark:bg-slate-950/40">
                    {countdown.isPast ? (
                      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                        Exam date has passed
                      </p>
                    ) : (
                      <div className="grid grid-cols-4 gap-3 text-center">
                        {[
                          { label: 'Days', value: countdown.days },
                          { label: 'Hours', value: countdown.hours },
                          { label: 'Minutes', value: countdown.minutes },
                          { label: 'Seconds', value: countdown.seconds },
                        ].map((unit) => (
                          <div key={unit.label}>
                            <div
                              className={`font-mono text-2xl font-semibold tabular-nums ${
                                countdown.days <= 3
                                  ? 'text-red-600 dark:text-red-400'
                                  : countdown.days <= 10
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {String(unit.value).padStart(2, '0')}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {unit.label}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Syllabus Revision Checklist */}
                  <div className="px-5 py-4">
                    <div className="mb-3 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Syllabus Revision
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {doneCount}/{totalTopics} topics ({prepPercent}%)
                      </span>
                    </div>

                    <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all"
                        style={{ width: `${prepPercent}%` }}
                      />
                    </div>

                    <ul className="space-y-2">
                      {exam.topics.map((topic) => (
                        <li key={topic.id}>
                          <button
                            type="button"
                            onClick={() => onToggleTopic(exam.id, topic.id)}
                            className="flex w-full items-center gap-2.5 text-left text-sm transition-colors hover:text-slate-900 dark:hover:text-white"
                          >
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                topic.done
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {topic.done && <Check className="h-3 w-3" />}
                            </span>
                            <span
                              className={
                                topic.done
                                  ? 'text-slate-400 line-through dark:text-slate-500'
                                  : 'text-slate-700 dark:text-slate-200'
                              }
                            >
                              {topic.label}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-3 flex items-center gap-2">
                      <input
                        type="text"
                        value={newTopicDrafts[exam.id] ?? ''}
                        onChange={(e) =>
                          setNewTopicDrafts((prev) => ({ ...prev, [exam.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddInlineTopic(exam.id);
                          }
                        }}
                        placeholder="Add revision topic..."
                        className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddInlineTopic(exam.id)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        Add Topic
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Exam Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingExam ? 'Edit Exam' : 'Schedule Exam'}
        subtitle="Set the date, room, and syllabus topics to revise."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Exam Title
            </label>
            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g. Midterm I: Calculus & Series"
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
                Room / Hall
              </label>
              <input
                type="text"
                value={formRoom}
                onChange={(e) => setFormRoom(e.target.value)}
                placeholder="e.g. Main Auditorium"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Date
              </label>
              <input
                type="date"
                required
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Start Time
              </label>
              <input
                type="time"
                required
                value={formTime}
                onChange={(e) => setFormTime(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Duration (min)
              </label>
              <input
                type="number"
                min={15}
                max={480}
                value={formDuration}
                onChange={(e) => setFormDuration(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Syllabus Topics (one per line)
            </label>
            <textarea
              rows={4}
              value={formTopicsText}
              onChange={(e) => setFormTopicsText(e.target.value)}
              placeholder={'Graph Traversal (BFS/DFS)\nShortest Paths\nDynamic Programming'}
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
              {editingExam ? 'Save Changes' : 'Add Exam'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
