import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Course } from '../types/academic';
import { Modal } from './Modal';

interface CoursesModalProps {
  open: boolean;
  onClose: () => void;
  courses: Course[];
  onAddCourse: (course: Omit<Course, 'id'>) => void;
  onDeleteCourse: (courseId: string) => void;
}

const ACCENT_PRESETS = [
  { label: 'Cobalt', hex: '#2563EB' },
  { label: 'Teal', hex: '#0D9488' },
  { label: 'Violet', hex: '#7C3AED' },
  { label: 'Amber', hex: '#D97706' },
  { label: 'Rose', hex: '#E11D48' },
  { label: 'Emerald', hex: '#16A34A' },
];

export function CoursesModal({
  open,
  onClose,
  courses,
  onAddCourse,
  onDeleteCourse,
}: CoursesModalProps) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [instructor, setInstructor] = useState('');
  const [credits, setCredits] = useState(3);
  const [accentHex, setAccentHex] = useState(ACCENT_PRESETS[0].hex);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    onAddCourse({
      code: code.trim().toUpperCase(),
      name: name.trim(),
      instructor: instructor.trim() || 'TBA',
      credits: Number(credits) || 3,
      accentHex,
    });
    setCode('');
    setName('');
    setInstructor('');
    setCredits(3);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Manage Courses"
      subtitle="Courses sync across your timetable, assignments, exams, and attendance."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-6">
        <form onSubmit={handleSubmit} className="space-y-4 border-b border-slate-200 pb-6 dark:border-slate-800">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Course Code
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. CS 402"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Course Title
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Operating Systems"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Instructor
              </label>
              <input
                type="text"
                value={instructor}
                onChange={(e) => setInstructor(e.target.value)}
                placeholder="e.g. Dr. Alan Grant"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Credits
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={credits}
                onChange={(e) => setCredits(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Color</span>
              <div className="flex items-center gap-1.5">
                {ACCENT_PRESETS.map((preset) => (
                  <button
                    key={preset.hex}
                    type="button"
                    aria-label={`Select ${preset.label} color`}
                    onClick={() => setAccentHex(preset.hex)}
                    className={`h-6 w-6 rounded-md border transition-transform ${
                      accentHex === preset.hex
                        ? 'scale-110 border-slate-900 ring-2 ring-slate-900/20 dark:border-white dark:ring-white/30'
                        : 'border-transparent opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: preset.hex }}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Add Course
            </button>
          </div>
        </form>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Enrolled Courses ({courses.length})
          </h3>
          {courses.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              No courses added yet. Add your first course above.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {courses.map((course) => (
                <div key={course.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: course.accentHex }}
                      />
                      <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {course.code}
                      </span>
                      <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {course.name}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {course.instructor} <span aria-hidden="true">·</span> {course.credits} credits
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteCourse(course.id)}
                    aria-label={`Remove ${course.code}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
