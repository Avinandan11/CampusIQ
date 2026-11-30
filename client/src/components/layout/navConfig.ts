import {
  CalendarCheck2,
  CalendarRange,
  ClipboardList,
  HeartPulse,
  LayoutDashboard,
  Settings,
  Sparkles,
  Timer,
  Trophy,
  type LucideIcon,
} from 'lucide-react';

export type NavSectionId =
  | 'dashboard'
  | 'attendance'
  | 'study-planner'
  | 'assignments'
  | 'focus-timer'
  | 'ai-assistant'
  | 'digital-wellness'
  | 'achievements'
  | 'settings';

export interface NavItem {
  id: NavSectionId;
  label: string;
  group: 'Overview' | 'Intelligence' | 'System';
  icon: LucideIcon;
  badge?: string;
  description: string;
  plannedModule: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    group: 'Overview',
    icon: LayoutDashboard,
    description: 'Unified command center for academic velocity, attendance buffers, and daily focus.',
    plannedModule: 'Design System & Shell',
  },
  {
    id: 'attendance',
    label: 'Attendance',
    group: 'Overview',
    icon: CalendarCheck2,
    description: 'Course attendance logs, safe-to-skip class budgets, and threshold risk alerts.',
    plannedModule: 'Module 5 · Attendance Tracking',
  },
  {
    id: 'study-planner',
    label: 'Study Planner',
    group: 'Overview',
    icon: CalendarRange,
    description: 'Adaptive weekly study blocks balanced around exams, labs, and energy peaks.',
    plannedModule: 'Planned Extension',
  },
  {
    id: 'assignments',
    label: 'Assignments',
    group: 'Overview',
    icon: ClipboardList,
    description: 'Assessments, weighted coursework grades, deadlines, and GPA impact projections.',
    plannedModule: 'Module 6 · Academic Performance',
  },
  {
    id: 'focus-timer',
    label: 'Focus Timer',
    group: 'Intelligence',
    icon: Timer,
    description: 'Deep-work Pomodoro sessions synced to active courses and study goals.',
    plannedModule: 'Planned Extension',
  },
  {
    id: 'ai-assistant',
    label: 'AI Assistant',
    group: 'Intelligence',
    icon: Sparkles,
    badge: 'Beta',
    description: 'Context-aware academic copilot for syllabus planning and grade simulations.',
    plannedModule: 'Planned Extension',
  },
  {
    id: 'digital-wellness',
    label: 'Digital Wellness',
    group: 'Intelligence',
    icon: HeartPulse,
    description: 'Study-rest balance, burnout prevention signals, and healthy screen cadence.',
    plannedModule: 'Planned Extension',
  },
  {
    id: 'achievements',
    label: 'Achievements',
    group: 'Intelligence',
    icon: Trophy,
    description: 'Consistency streaks, attendance milestones, and academic honors.',
    plannedModule: 'Planned Extension',
  },
  {
    id: 'settings',
    label: 'Settings',
    group: 'System',
    icon: Settings,
    description: 'Student profile, target GPA, minimum attendance threshold, and security.',
    plannedModule: 'Module 4 · Profile Management',
  },
];
