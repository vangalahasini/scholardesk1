import { DayOfWeek } from '../types/academic';

export interface AttendanceInsight {
  percentage: number;
  status: 'safe' | 'borderline' | 'below';
  statusLabel: string;
  classesNeeded: number;
  classesCanMiss: number;
  actionSummary: string;
}

export function calculateAttendanceMetrics(
  attended: number,
  total: number,
  targetPercent: number
): AttendanceInsight {
  const safeTarget = Math.min(Math.max(targetPercent, 1), 100);
  if (total <= 0) {
    return {
      percentage: 100,
      status: 'safe',
      statusLabel: 'No classes logged',
      classesNeeded: 0,
      classesCanMiss: 0,
      actionSummary: 'Log your first class to begin tracking.',
    };
  }

  const percentage = (attended / total) * 100;
  const targetRatio = safeTarget / 100;

  if (percentage < safeTarget) {
    // Solve (attended + x) / (total + x) >= targetRatio
    // x >= (targetRatio * total - attended) / (1 - targetRatio)
    const classesNeeded =
      safeTarget >= 100
        ? attended < total
          ? Infinity
          : 0
        : Math.max(0, Math.ceil((targetRatio * total - attended) / (1 - targetRatio)));

    return {
      percentage,
      status: 'below',
      statusLabel: `Below ${safeTarget}%`,
      classesNeeded,
      classesCanMiss: 0,
      actionSummary:
        classesNeeded === Infinity
          ? 'Cannot reach 100% after missing a class.'
          : `Attend next ${classesNeeded} consecutive ${classesNeeded === 1 ? 'class' : 'classes'} to reach ${safeTarget}%.`,
    };
  }

  // Solve attended / (total + y) >= targetRatio -> y <= attended / targetRatio - total
  const classesCanMiss = Math.max(0, Math.floor(attended / targetRatio - total));
  const isBorderline = percentage - safeTarget < 5;

  return {
    percentage,
    status: isBorderline ? 'borderline' : 'safe',
    statusLabel: isBorderline ? 'Near threshold' : 'On track',
    classesNeeded: 0,
    classesCanMiss,
    actionSummary:
      classesCanMiss === 0
        ? `At threshold — do not miss the next class to stay at ${safeTarget}%.`
        : `Can safely miss ${classesCanMiss} ${classesCanMiss === 1 ? 'class' : 'classes'} and stay at or above ${safeTarget}%.`,
  };
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  isPast: boolean;
}

export function getTimeRemaining(dateStr: string, timeStr: string, nowMs: number = Date.now()): CountdownParts {
  const target = new Date(`${dateStr}T${timeStr || '09:00'}:00`).getTime();
  const diff = target - nowMs;

  if (Number.isNaN(target) || diff <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalMs: diff,
      isPast: true,
    };
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  return { days, hours, minutes, seconds, totalMs: diff, isPast: false };
}

export interface DueStatus {
  label: string;
  urgency: 'done' | 'overdue' | 'soon' | 'upcoming';
  daysDiff: number;
}

export function getDueStatus(dueDate: string, dueTime: string, completed: boolean, nowMs: number = Date.now()): DueStatus {
  if (completed) {
    return { label: 'Completed', urgency: 'done', daysDiff: 0 };
  }

  const now = new Date(nowMs);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const [y, m, d] = dueDate.split('-').map(Number);
  const dueDayStart = new Date(y, (m || 1) - 1, d || 1).getTime();
  const daysDiff = Math.round((dueDayStart - todayStart) / (1000 * 60 * 60 * 24));

  const dueExact = new Date(`${dueDate}T${dueTime || '23:59'}:00`).getTime();
  if (dueExact < nowMs) {
    const overdueDays = Math.abs(daysDiff);
    return {
      label: overdueDays === 0 ? 'Overdue today' : `Overdue by ${overdueDays}d`,
      urgency: 'overdue',
      daysDiff,
    };
  }

  if (daysDiff === 0) {
    return { label: 'Due today', urgency: 'soon', daysDiff: 0 };
  }
  if (daysDiff === 1) {
    return { label: 'Due tomorrow', urgency: 'soon', daysDiff: 1 };
  }
  if (daysDiff <= 3) {
    return { label: `Due in ${daysDiff} days`, urgency: 'soon', daysDiff };
  }
  return { label: `Due in ${daysDiff} days`, urgency: 'upcoming', daysDiff };
}

export function formatTime12h(time24: string): string {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr || '0');
  if (Number.isNaN(h)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatDateShort(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getCurrentDayOfWeek(date: Date = new Date()): DayOfWeek {
  const map: Record<number, DayOfWeek> = {
    0: 'Mon', // Fallback to Mon on Sunday so agenda remains helpful
    1: 'Mon',
    2: 'Tue',
    3: 'Wed',
    4: 'Thu',
    5: 'Fri',
    6: 'Sat',
  };
  return map[date.getDay()] ?? 'Mon';
}

export function toDateInputString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToToday(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return toDateInputString(d);
}
