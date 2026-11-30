import { useMemo, useState, type ReactNode } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarCheck2,
  CalendarPlus,
  ClipboardList,
  Clock,
  Flame,
  GraduationCap,
  PlusCircle,
  Quote,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Timer,
} from 'lucide-react';
import {
  analyzeAttendance,
  computeAssignmentStats,
  diffDaysIso,
  formatDueDateLabel,
  formatIsoDateLocal,
  getUpcomingPendingAssignments,
  isAssignmentOverdue,
  type AssignmentItem,
  type AssignmentPriority,
  type StudyPlannerState,
} from '@campusiq/shared';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ProgressBar,
  StatCard,
  useToast,
  type BadgeVariant,
} from '../components/ui';
import type { NavSectionId } from '../components/layout/navConfig';
import {
  formatCurrentDate,
  getTimeGreeting,
  getUpcomingExams,
  MOTIVATIONAL_QUOTES,
  QUICK_ACTIONS,
  STUDENT_DEMO,
  WEEKLY_STUDY_DATA,
  type WeeklyStudyPoint,
} from '../data/dashboardDemo';
import { loadAssignmentsFromStorage } from '../utils/assignmentsStorage';
import { loadAttendanceFromStorage } from '../utils/attendanceStorage';
import {
  loadSettingsFromStorage,
  type StudentSettings,
} from '../utils/settingsStorage';
import './dashboard.css';

export interface DashboardHomeProps {
  onNavigate: (id: NavSectionId) => void;
  assignments?: AssignmentItem[];
  studentSettings?: StudentSettings;
}

const PRIORITY_VARIANT: Record<AssignmentPriority, BadgeVariant> = {
  High: 'danger',
  Medium: 'warning',
  Low: 'cyan',
};

const QUICK_ACTION_ICONS: Record<NavSectionId, ReactNode> = {
  assignments: <PlusCircle size={18} />,
  'study-planner': <CalendarPlus size={18} />,
  'focus-timer': <Timer size={18} />,
  attendance: <CalendarCheck2 size={18} />,
  dashboard: <Sparkles size={18} />,
  'ai-assistant': <Sparkles size={18} />,
  'digital-wellness': <Sparkles size={18} />,
  achievements: <Sparkles size={18} />,
  settings: <Sparkles size={18} />,
};

interface ProductivityTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: WeeklyStudyPoint }>;
}

function ProductivityTooltip({ active, payload }: ProductivityTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="ciq-chart-tooltip">
      <div className="ciq-chart-tooltip__day">{point.fullDay}</div>
      <div className="ciq-chart-tooltip__row tabular-nums">{point.hours.toFixed(1)} hours studied</div>
      <div className="ciq-chart-tooltip__sub tabular-nums">{point.sessions} focus sessions</div>
    </div>
  );
}

function CircularAttendanceRing({
  currentPct,
  isSafe,
}: {
  currentPct: number;
  isSafe: boolean;
}) {
  const size = 152;
  const strokeWidth = 11;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, currentPct));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="ciq-ring-box"
      role="img"
      aria-label={`Current attendance ${currentPct} percent`}
    >
      <svg className="ciq-ring-svg" width={size} height={size}>
        <defs>
          <linearGradient id="ciqAttendanceGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isSafe ? '#22d3ee' : '#fbbf24'} />
            <stop offset="55%" stopColor={isSafe ? '#3b82f6' : '#f59e0b'} />
            <stop offset="100%" stopColor={isSafe ? '#7c3aed' : '#ef4444'} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(148, 163, 184, 0.14)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#ciqAttendanceGrad)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{ transition: 'stroke-dashoffset 500ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="ciq-ring-center">
        <span className="ciq-ring-center__val tabular-nums">{currentPct}%</span>
        <span className="ciq-ring-center__label">Overall Rate</span>
      </div>
    </div>
  );
}

export function DashboardHome({
  onNavigate,
  assignments,
  studentSettings,
}: DashboardHomeProps) {
  const { pushToast } = useToast();
  const [quoteIndex, setQuoteIndex] = useState(0);

  const now = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => formatIsoDateLocal(now), [now]);
  const greeting = getTimeGreeting(now);
  const currentDate = formatCurrentDate(now);
  const resolvedSettings = useMemo(
    () => studentSettings ?? loadSettingsFromStorage(),
    [studentSettings]
  );
  const resolvedAssignments = useMemo(
    () => assignments ?? loadAssignmentsFromStorage(),
    [assignments]
  );
  const assignmentStats = useMemo(
    () => computeAssignmentStats(resolvedAssignments, todayIso),
    [resolvedAssignments, todayIso]
  );
  const deadlines = useMemo(
    () => getUpcomingPendingAssignments(resolvedAssignments, todayIso, 3),
    [resolvedAssignments, todayIso]
  );
  const exams = useMemo(() => {
    try {
      const raw = window.localStorage.getItem('campusiq_study_planner_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as StudyPlannerState;
        if (Array.isArray(parsed.subjects)) {
          return [...parsed.subjects]
            .map((s) => {
              const daysRemaining = diffDaysIso(todayIso, s.examDate);
              const [y, m, d] = s.examDate.split('-').map(Number);
              const dateLabel = new Intl.DateTimeFormat('en-US', {
                month: 'short',
                day: 'numeric',
              }).format(new Date(y!, (m ?? 1) - 1, d ?? 1));
              return {
                id: s.id,
                subject: s.name,
                code: s.difficulty,
                dateLabel,
                daysRemaining,
              };
            })
            .sort((a, b) => a.daysRemaining - b.daysRemaining)
            .slice(0, 3);
        }
      }
    } catch {
      // Fall back to demo exams
    }
    return getUpcomingExams(now);
  }, [now, todayIso]);

  const attendanceAnalysis = useMemo(
    () => analyzeAttendance(loadAttendanceFromStorage()),
    []
  );
  const currentAttendance = Math.round(attendanceAnalysis.currentPercentage ?? 0);
  const targetAttendance = attendanceAnalysis.targetPercentage;
  const attendanceBuffer = currentAttendance - targetAttendance;
  const isAttendanceSafe = attendanceAnalysis.status === 'safe';

  const activeQuote = MOTIVATIONAL_QUOTES[quoteIndex] ?? MOTIVATIONAL_QUOTES[0]!;

  const handleQuickAction = (target: NavSectionId, label: string) => {
    onNavigate(target);
    pushToast({
      title: label,
      description: `Opened the ${label.toLowerCase()} workspace.`,
      variant: 'info',
      durationMs: 2600,
    });
  };

  return (
    <div className="ciq-dash">
      {/* 1. Welcome Section */}
      <section className="ciq-welcome" aria-label="Welcome">
        <div>
          <div className="ciq-welcome__eyebrow">
            <Sparkles size={13} />
            <span>CampusIQ Intelligence Hub</span>
          </div>
          <h1 className="ciq-welcome__title">
            {greeting}, <span className="ciq-welcome__name">{resolvedSettings.studentName}</span>
          </h1>
          <p className="ciq-welcome__subtitle">{STUDENT_DEMO.subtitle}</p>
        </div>

        <div className="ciq-welcome__meta">
          <div className="ciq-date-pill">
            <Calendar size={15} style={{ color: 'var(--accent-cyan)' }} />
            <span>{currentDate}</span>
          </div>
          <Badge variant="accent">{resolvedSettings.program}</Badge>
        </div>
      </section>

      {/* 2. Four Summary Cards */}
      <section className="ciq-grid-4" aria-label="Summary metrics">
        <StatCard
          label="Attendance"
          value={
            attendanceAnalysis.currentPercentage === null
              ? '—'
              : `${currentAttendance}%`
          }
          icon={<CalendarCheck2 size={18} />}
          badge={
            <Badge
              variant={
                attendanceAnalysis.status === 'safe'
                  ? 'success'
                  : attendanceAnalysis.status === 'warning'
                    ? 'warning'
                    : attendanceAnalysis.status === 'critical'
                      ? 'danger'
                      : 'default'
              }
            >
              {attendanceAnalysis.statusLabel}
            </Badge>
          }
          footerLeft="Target threshold"
          footerRight={`${targetAttendance}% min`}
        />
        <StatCard
          label="Assignments pending"
          value={String(assignmentStats.pending)}
          icon={<ClipboardList size={18} />}
          badge={
            assignmentStats.overdue > 0 ? (
              <Badge variant="danger">{assignmentStats.overdue} overdue</Badge>
            ) : assignmentStats.pending > 0 ? (
              <Badge variant="warning">{Math.min(3, assignmentStats.pending)} due soon</Badge>
            ) : (
              <Badge variant="success">All caught up</Badge>
            )
          }
          footerLeft="Active coursework"
          footerRight={`${assignmentStats.completed}/${assignmentStats.total} done`}
        />
        <StatCard
          label="Study time this week"
          value={`${STUDENT_DEMO.studyHoursWeek} hours`}
          icon={<Clock size={18} />}
          badge={<Badge variant="cyan">+1.5h vs last wk</Badge>}
          footerLeft="Mon – Sun total"
          footerRight="22 sessions"
        />
        <StatCard
          label="Current study streak"
          value={`${STUDENT_DEMO.studyStreakDays} days`}
          icon={<Flame size={18} />}
          badge={<Badge variant="accent">Active</Badge>}
          footerLeft="Daily goal"
          footerRight="Personal best: 9d"
        />
      </section>

      {/* 3. Weekly Productivity Chart + 4. Attendance Overview */}
      <section className="ciq-dash-main">
        <Card>
          <CardHeader
            title="Weekly Productivity"
            subtitle="Monday to Sunday focused study hours (12.0 hrs total)"
            action={<Badge variant="cyan">Mon – Sun</Badge>}
          />
          <div className="ciq-chart-wrap">
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart
                data={WEEKLY_STUDY_DATA}
                margin={{ top: 10, right: 10, left: -18, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="ciqStudyArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.42} />
                    <stop offset="55%" stopColor="#7c3aed" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="ciqStudyStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#22d3ee" />
                    <stop offset="55%" stopColor="#3b82f6" />
                    <stop offset="100%" stopColor="#7c3aed" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="rgba(148, 163, 184, 0.12)"
                  strokeDasharray="4 4"
                  vertical={false}
                />
                <XAxis
                  dataKey="day"
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  unit="h"
                  domain={[0, 3]}
                />
                <Tooltip
                  content={<ProductivityTooltip />}
                  cursor={{ stroke: 'rgba(34, 211, 238, 0.35)', strokeWidth: 1.5 }}
                />
                <Area
                  type="monotone"
                  dataKey="hours"
                  stroke="url(#ciqStudyStroke)"
                  strokeWidth={2.75}
                  fillOpacity={1}
                  fill="url(#ciqStudyArea)"
                  activeDot={{
                    r: 6,
                    fill: '#22d3ee',
                    stroke: '#060913',
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Attendance Overview"
            subtitle="Standing vs minimum eligibility target"
            action={
              <Badge
                variant={
                  attendanceAnalysis.status === 'safe'
                    ? 'success'
                    : attendanceAnalysis.status === 'warning'
                      ? 'warning'
                      : attendanceAnalysis.status === 'critical'
                        ? 'danger'
                        : 'default'
                }
                icon={isAttendanceSafe ? <ShieldCheck size={12} /> : <ShieldAlert size={12} />}
              >
                {attendanceAnalysis.statusLabel}
              </Badge>
            }
          />
          <div className="ciq-ring-layout">
            <CircularAttendanceRing currentPct={currentAttendance} isSafe={isAttendanceSafe} />

            <div className="ciq-attendance-metrics">
              <div className="ciq-mini-metric">
                <div className="ciq-mini-metric__label">Current</div>
                <div className="ciq-mini-metric__val tabular-nums">{currentAttendance}%</div>
              </div>
              <div className="ciq-mini-metric">
                <div className="ciq-mini-metric__label">Target</div>
                <div className="ciq-mini-metric__val tabular-nums">{targetAttendance}%</div>
              </div>
            </div>

            <ProgressBar
              label={
                isAttendanceSafe
                  ? `Buffer: +${attendanceBuffer}% above target`
                  : `Below target by ${Math.abs(attendanceBuffer)}%`
              }
              value={currentAttendance}
              valueLabel={`${currentAttendance}% / ${targetAttendance}%`}
              tone={isAttendanceSafe ? 'success' : 'warning'}
              size="sm"
            />
          </div>
        </Card>
      </section>

      {/* 5. Upcoming Deadlines + 6. Upcoming Exams */}
      <section className="ciq-dash-secondary">
        <Card>
          <CardHeader
            title="Upcoming Deadlines"
            subtitle="Next 3 prioritized coursework submissions"
            action={
              <Button
                variant="ghost"
                size="sm"
                rightIcon={<ArrowRight size={14} />}
                onClick={() => onNavigate('assignments')}
              >
                View all
              </Button>
            }
          />
          <div className="ciq-list">
            {deadlines.length === 0 ? (
              <div
                style={{
                  padding: '1.15rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px dashed var(--border-default)',
                  color: 'var(--text-secondary)',
                  fontSize: '0.86rem',
                  textAlign: 'center',
                }}
              >
                No upcoming deadlines — you&apos;re all caught up.
              </div>
            ) : (
              deadlines.map((item) => {
                const overdue = isAssignmentOverdue(item, todayIso);
                return (
                  <div key={item.id} className="ciq-list-row">
                    <div className="ciq-list-row__main">
                      <span className="ciq-list-row__title">{item.title}</span>
                      <span className="ciq-list-row__meta">
                        <span>{item.subject}</span>
                        <span>•</span>
                        <span>{formatDueDateLabel(item.dueDate, todayIso)}</span>
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      {overdue && <Badge variant="danger">Overdue</Badge>}
                      <Badge variant={PRIORITY_VARIANT[item.priority]}>{item.priority}</Badge>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Upcoming Exams"
            subtitle="Exam countdown and preparation window"
            action={<Badge variant="accent" icon={<GraduationCap size={12} />}>Midterms</Badge>}
          />
          <div className="ciq-list">
            {exams.length === 0 ? (
              <div
                style={{
                  padding: '1.15rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px dashed var(--border-default)',
                  color: 'var(--text-secondary)',
                  fontSize: '0.86rem',
                  textAlign: 'center',
                }}
              >
                No upcoming exams scheduled in Study Planner.
              </div>
            ) : (
              exams.map((exam) => (
                <div key={exam.id} className="ciq-list-row">
                  <div className="ciq-list-row__main">
                    <span className="ciq-list-row__title">{exam.subject}</span>
                    <span className="ciq-list-row__meta">
                      <BookOpen size={13} />
                      <span>{exam.code}</span>
                      <span>•</span>
                      <span>{exam.dateLabel}</span>
                    </span>
                  </div>
                  <Badge variant={exam.daysRemaining <= 5 ? 'warning' : 'cyan'}>
                    <span className="tabular-nums">
                      {exam.daysRemaining < 0
                        ? 'Passed'
                        : exam.daysRemaining === 0
                          ? 'Today'
                          : `${exam.daysRemaining} days left`}
                    </span>
                  </Badge>
                </div>
              ))
            )}
          </div>
        </Card>
      </section>

      {/* 7. Quick Actions + 8. Motivational Quote Card */}
      <section className="ciq-dash-bottom">
        <Card>
          <CardHeader
            title="Quick Actions"
            subtitle="Jump directly into core student workflows"
          />
          <div className="ciq-quick-grid">
            {QUICK_ACTIONS.map((action) => (
              <button
                key={action.id}
                type="button"
                className="ciq-quick-btn"
                onClick={() => handleQuickAction(action.target, action.label)}
              >
                <span className="ciq-quick-btn__icon" aria-hidden="true">
                  {QUICK_ACTION_ICONS[action.target]}
                </span>
                <div>
                  <div className="ciq-quick-btn__title">{action.label}</div>
                  <div className="ciq-quick-btn__desc">{action.description}</div>
                </div>
              </button>
            ))}
          </div>
        </Card>

        <Card className="ciq-quote-card">
          <CardHeader
            title="Daily Inspiration"
            subtitle="Mindset for consistent progress"
            action={
              <Button
                variant="ghost"
                size="sm"
                aria-label="Next motivational quote"
                leftIcon={<RefreshCw size={14} />}
                onClick={() =>
                  setQuoteIndex((idx) => (idx + 1) % MOTIVATIONAL_QUOTES.length)
                }
              >
                Next
              </Button>
            }
          />
          <div>
            <Quote
              size={22}
              style={{ color: 'var(--accent-cyan)', opacity: 0.75, marginBottom: '0.6rem' }}
              aria-hidden="true"
            />
            <blockquote className="ciq-quote-text">“{activeQuote.text}”</blockquote>
          </div>
          <div className="ciq-quote-author">
            <span>— {activeQuote.author}</span>
            <Badge variant="default">Daily Focus</Badge>
          </div>
        </Card>
      </section>
    </div>
  );
}
