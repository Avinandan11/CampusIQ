import type { NavSectionId } from '../components/layout/navConfig';

export interface WeeklyStudyPoint {
  day: string;
  fullDay: string;
  hours: number;
  sessions: number;
}

export interface DeadlineItem {
  id: string;
  title: string;
  course: string;
  dueDateLabel: string;
  priority: 'High' | 'Medium' | 'Low';
}

export interface ExamItem {
  id: string;
  subject: string;
  code: string;
  dateLabel: string;
  daysRemaining: number;
}

export interface QuickActionItem {
  id: string;
  label: string;
  description: string;
  target: NavSectionId;
}

export interface QuoteItem {
  text: string;
  author: string;
}

export function getTimeGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatCurrentDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function formatOffsetDate(baseDate: Date, offsetDays: number): string {
  const target = new Date(baseDate);
  target.setDate(target.getDate() + offsetDays);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(target);
}

export const STUDENT_DEMO = {
  name: 'Alex Morgan',
  initials: 'AM',
  program: 'B.S. Computer Science',
  subtitle: "Let's make today count.",
  attendanceCurrentPct: 82,
  attendanceTargetPct: 75,
  assignmentsPending: 5,
  studyHoursWeek: 12,
  studyStreakDays: 4,
};

export const WEEKLY_STUDY_DATA: WeeklyStudyPoint[] = [
  { day: 'Mon', fullDay: 'Monday', hours: 1.5, sessions: 3 },
  { day: 'Tue', fullDay: 'Tuesday', hours: 2.0, sessions: 4 },
  { day: 'Wed', fullDay: 'Wednesday', hours: 1.8, sessions: 3 },
  { day: 'Thu', fullDay: 'Thursday', hours: 2.2, sessions: 4 },
  { day: 'Fri', fullDay: 'Friday', hours: 1.5, sessions: 3 },
  { day: 'Sat', fullDay: 'Saturday', hours: 1.8, sessions: 3 },
  { day: 'Sun', fullDay: 'Sunday', hours: 1.2, sessions: 2 },
];

export function getUpcomingDeadlines(baseDate: Date = new Date()): DeadlineItem[] {
  return [
    {
      id: 'asg-1',
      title: 'Distributed Systems Lab 4',
      course: 'CS 410',
      dueDateLabel: `Tomorrow · ${formatOffsetDate(baseDate, 1)}`,
      priority: 'High',
    },
    {
      id: 'asg-2',
      title: 'Linear Algebra Problem Set 6',
      course: 'MATH 240',
      dueDateLabel: formatOffsetDate(baseDate, 3),
      priority: 'Medium',
    },
    {
      id: 'asg-3',
      title: 'HCI Usability Audit Reflection',
      course: 'CS 352',
      dueDateLabel: formatOffsetDate(baseDate, 6),
      priority: 'Low',
    },
  ];
}

export function getUpcomingExams(baseDate: Date = new Date()): ExamItem[] {
  return [
    {
      id: 'ex-1',
      subject: 'Algorithms & Complexity',
      code: 'CS 320',
      dateLabel: formatOffsetDate(baseDate, 4),
      daysRemaining: 4,
    },
    {
      id: 'ex-2',
      subject: 'Database Systems',
      code: 'CS 340',
      dateLabel: formatOffsetDate(baseDate, 9),
      daysRemaining: 9,
    },
    {
      id: 'ex-3',
      subject: 'Probability & Statistics',
      code: 'STAT 215',
      dateLabel: formatOffsetDate(baseDate, 15),
      daysRemaining: 15,
    },
  ];
}

export const QUICK_ACTIONS: QuickActionItem[] = [
  {
    id: 'qa-assignment',
    label: 'Add assignment',
    description: 'Log due dates & weights',
    target: 'assignments',
  },
  {
    id: 'qa-study-plan',
    label: 'Create study plan',
    description: 'Schedule weekly blocks',
    target: 'study-planner',
  },
  {
    id: 'qa-focus',
    label: 'Start focus session',
    description: 'Launch 25m deep work',
    target: 'focus-timer',
  },
  {
    id: 'qa-attendance',
    label: 'Check attendance',
    description: 'View class buffer',
    target: 'attendance',
  },
];

export const MOTIVATIONAL_QUOTES: QuoteItem[] = [
  {
    text: 'Success is the sum of small efforts, repeated day in and day out.',
    author: 'Robert Collier',
  },
  {
    text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.',
    author: 'Will Durant',
  },
  {
    text: 'Focus on being productive instead of busy.',
    author: 'Tim Ferriss',
  },
];
