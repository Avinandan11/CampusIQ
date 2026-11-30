import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Circle,
  Clock,
  HeartPulse,
  Info,
  Lightbulb,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  buildWeeklyScreenTimeTrend,
  calculateWellnessScore,
  createDefaultWellnessState,
  formatIsoDateLocal,
  generateWellnessRecommendations,
  validateScreenTimeInput,
  WELLNESS_HABITS,
  type WeeklyScreenTimePoint,
  type WellnessHabitId,
  type WellnessState,
} from '@campusiq/shared';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  PageHeader,
  ProgressBar,
  StatCard,
  useToast,
  type BadgeVariant,
} from '../components/ui';
import './wellness.css';

const WELLNESS_STORAGE_KEY = 'campusiq_wellness_v1';

function loadWellnessState(): WellnessState {
  try {
    const raw = window.localStorage.getItem(WELLNESS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WellnessState>;
      if (
        typeof parsed.screenTimeHours === 'number' &&
        typeof parsed.screenTimeMinutes === 'number' &&
        Array.isArray(parsed.completedHabits)
      ) {
        return {
          screenTimeHours: parsed.screenTimeHours,
          screenTimeMinutes: parsed.screenTimeMinutes,
          completedHabits: parsed.completedHabits as WellnessHabitId[],
          updatedAt: parsed.updatedAt ?? new Date().toISOString(),
        };
      }
    }
  } catch {
    // Fall back to default state
  }
  return createDefaultWellnessState();
}

function WeeklyTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: WeeklyScreenTimePoint }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="ciq-chart-tooltip">
      <div className="ciq-chart-tooltip__day">{item.dateLabel}</div>
      <div className="ciq-chart-tooltip__row tabular-nums">{item.hours.toFixed(1)} hrs</div>
      <div className="ciq-chart-tooltip__sub">
        {item.isToday ? 'Live user entry' : 'Sample baseline'}
      </div>
    </div>
  );
}

function DailyBarTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: { label: string; hours: number } }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="ciq-chart-tooltip">
      <div className="ciq-chart-tooltip__day">{item.label}</div>
      <div className="ciq-chart-tooltip__row tabular-nums">{item.hours.toFixed(2)} hrs</div>
    </div>
  );
}

const REC_BADGE: Record<'high' | 'medium' | 'positive', BadgeVariant> = {
  high: 'warning',
  medium: 'cyan',
  positive: 'success',
};

export function WellnessPage() {
  const { pushToast } = useToast();
  const todayIso = useMemo(() => formatIsoDateLocal(new Date()), []);

  const initial = useMemo(() => loadWellnessState(), []);
  const [hoursText, setHoursText] = useState(() => String(initial.screenTimeHours));
  const [minutesText, setMinutesText] = useState(() => String(initial.screenTimeMinutes));
  const [completedHabits, setCompletedHabits] = useState<WellnessHabitId[]>(
    () => initial.completedHabits
  );

  const parsedHours = hoursText.trim() === '' ? Number.NaN : Number(hoursText);
  const parsedMinutes = minutesText.trim() === '' ? Number.NaN : Number(minutesText);

  const validation = useMemo(
    () => validateScreenTimeInput(parsedHours, parsedMinutes),
    [parsedHours, parsedMinutes]
  );

  const safeHours = validation.valid ? parsedHours : initial.screenTimeHours;
  const safeMinutes = validation.valid ? parsedMinutes : initial.screenTimeMinutes;

  useEffect(() => {
    if (!validation.valid) return;
    try {
      const payload: WellnessState = {
        screenTimeHours: parsedHours,
        screenTimeMinutes: parsedMinutes,
        completedHabits,
        updatedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(WELLNESS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [validation.valid, parsedHours, parsedMinutes, completedHabits]);

  const score = useMemo(
    () => calculateWellnessScore(safeHours, safeMinutes, completedHabits),
    [safeHours, safeMinutes, completedHabits]
  );

  const recommendations = useMemo(
    () => generateWellnessRecommendations(safeHours, safeMinutes, completedHabits),
    [safeHours, safeMinutes, completedHabits]
  );

  const weeklyTrend = useMemo(
    () => buildWeeklyScreenTimeTrend(score.totalScreenHours, todayIso),
    [score.totalScreenHours, todayIso]
  );

  const weeklyAverage = useMemo(() => {
    const sum = weeklyTrend.reduce((acc, p) => acc + p.hours, 0);
    return Math.round((sum / weeklyTrend.length) * 10) / 10;
  }, [weeklyTrend]);

  const dailyComparisonData = useMemo(
    () => [
      { label: 'Today Logged', hours: score.totalScreenHours, fill: '#22d3ee' },
      { label: 'Mindful Cap', hours: 6, fill: '#6366f1' },
      { label: 'Weekly Avg', hours: weeklyAverage, fill: '#3b82f6' },
    ],
    [score.totalScreenHours, weeklyAverage]
  );

  const habitPct = Math.round((score.completedCount / score.totalHabits) * 100);

  // Score ring math
  const ringSize = 158;
  const ringStrokeWidth = 12;
  const ringRadius = (ringSize - ringStrokeWidth) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - score.totalScore / 100);

  const scoreBadgeVariant: BadgeVariant =
    score.tier === 'balanced' ? 'success' : score.tier === 'moderate' ? 'cyan' : 'warning';

  const handleToggleHabit = (habitId: WellnessHabitId) => {
    setCompletedHabits((prev) =>
      prev.includes(habitId) ? prev.filter((id) => id !== habitId) : [...prev, habitId]
    );
  };

  const handleResetDefaults = () => {
    const fresh = createDefaultWellnessState();
    setHoursText(String(fresh.screenTimeHours));
    setMinutesText(String(fresh.screenTimeMinutes));
    setCompletedHabits(fresh.completedHabits);
    pushToast({
      title: 'Wellness Reset',
      description: 'Restored default screen time and habit checklist.',
      variant: 'info',
      durationMs: 2200,
    });
  };

  return (
    <div className="ciq-dw">
      <PageHeader
        eyebrow="Mindful Study Balance"
        eyebrowIcon={<HeartPulse size={13} />}
        title="Digital Wellness"
        subtitle="Track daily screen duration, complete restorative study habits, and review transparent rule-based balance tips."
        actions={
          <>
            <Badge variant="accent">Non-Clinical Self-Check</Badge>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RotateCcw size={14} />}
              onClick={handleResetDefaults}
            >
              Reset Defaults
            </Button>
          </>
        }
      />

      {/* Top KPI Cards */}
      <section className="ciq-grid-4" aria-label="Digital wellness overview metrics">
        <StatCard
          label="Digital Wellness Score"
          value={`${score.totalScore} / 100`}
          icon={<Sparkles size={18} />}
          badge={<Badge variant={scoreBadgeVariant}>{score.tierLabel}</Badge>}
          footerLeft="Rule-based score"
          footerRight={`${score.screenTimePoints} + ${score.habitPoints} pts`}
        />
        <StatCard
          label="Today's Screen Time"
          value={`${safeHours}h ${safeMinutes}m`}
          icon={<Clock size={18} />}
          badge={
            <Badge variant={score.totalScreenHours <= 6 ? 'success' : 'warning'}>
              {score.totalScreenHours <= 6 ? 'Within 6h cap' : 'Above 6h cap'}
            </Badge>
          }
          footerLeft="Mindful target"
          footerRight="≤ 6.0 hrs"
        />
        <StatCard
          label="Habits Completed"
          value={`${score.completedCount} / ${score.totalHabits}`}
          icon={<ShieldCheck size={18} />}
          badge={<Badge variant="cyan">{habitPct}%</Badge>}
          footerLeft="Daily checklist"
          footerRight={`+${score.habitPoints} pts`}
        />
        <StatCard
          label="Weekly Average"
          value={`${weeklyAverage} hrs`}
          icon={<HeartPulse size={18} />}
          badge={<Badge variant="accent">7-Day Trend</Badge>}
          footerLeft="6d sample + today"
          footerRight={`${score.totalScreenHours.toFixed(1)}h today`}
        />
      </section>

      {/* Daily Screen-Time Tracker + Transparent Score Card */}
      <section className="ciq-dw-top">
        <Card>
          <CardHeader
            title="Daily Screen-Time Tracker"
            subtitle="Enter today's screen time in hours and minutes"
            action={
              <Badge variant={validation.valid ? 'cyan' : 'danger'}>
                {validation.valid ? 'Saved Locally' : 'Invalid Input'}
              </Badge>
            }
          />

          <div className="ciq-dw-inputs">
            <div className="ciq-field">
              <label htmlFor="dw-hours" className="ciq-field__label">
                <span>Hours</span>
                <span className="ciq-field__hint">0 – 24</span>
              </label>
              <input
                id="dw-hours"
                type="number"
                min={0}
                max={24}
                step={1}
                className={`ciq-input ${validation.errors.hours ? 'ciq-input--error' : ''}`}
                value={hoursText}
                onChange={(e) => setHoursText(e.target.value)}
              />
              {validation.errors.hours && (
                <span className="ciq-field__error" role="alert">
                  {validation.errors.hours}
                </span>
              )}
            </div>

            <div className="ciq-field">
              <label htmlFor="dw-minutes" className="ciq-field__label">
                <span>Minutes</span>
                <span className="ciq-field__hint">0 – 59</span>
              </label>
              <input
                id="dw-minutes"
                type="number"
                min={0}
                max={59}
                step={1}
                className={`ciq-input ${validation.errors.minutes ? 'ciq-input--error' : ''}`}
                value={minutesText}
                onChange={(e) => setMinutesText(e.target.value)}
              />
              {validation.errors.minutes && (
                <span className="ciq-field__error" role="alert">
                  {validation.errors.minutes}
                </span>
              )}
            </div>
          </div>

          <div className="ciq-dw-chart-daily" aria-label="Daily screen time comparison chart">
            <ResponsiveContainer width="100%" height={170}>
              <BarChart
                data={dailyComparisonData}
                layout="vertical"
                margin={{ top: 8, right: 18, left: 16, bottom: 0 }}
              >
                <CartesianGrid
                  stroke="rgba(148, 163, 184, 0.12)"
                  strokeDasharray="4 4"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  domain={[0, 12]}
                  unit="h"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={92}
                  tick={{ fill: '#cbd5e1', fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<DailyBarTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.06)' }} />
                <Bar dataKey="hours" radius={[0, 6, 6, 0]} barSize={20}>
                  {dailyComparisonData.map((entry) => (
                    <Cell key={entry.label} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Digital Wellness Score"
            subtitle="Transparent rule-based breakdown (100 points max)"
            action={<Badge variant={scoreBadgeVariant}>{score.tierLabel}</Badge>}
          />

          <div className="ciq-dw-score-layout">
            <div
              className="ciq-dw-ring-box"
              role="img"
              aria-label={`Digital wellness score ${score.totalScore} out of 100`}
            >
              <svg className="ciq-ring-svg" width={ringSize} height={ringSize}>
                <defs>
                  <linearGradient id="ciqDwGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#22d3ee" />
                    <stop offset="55%" stopColor="#3b82f6" />
                    <stop offset="100%" stopColor="#34d399" />
                  </linearGradient>
                </defs>
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.15)"
                  strokeWidth={ringStrokeWidth}
                />
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringRadius}
                  fill="none"
                  stroke="url(#ciqDwGrad)"
                  strokeWidth={ringStrokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                />
              </svg>
              <div className="ciq-ring-center">
                <span className="ciq-ring-center__val tabular-nums" data-testid="wellness-score">
                  {score.totalScore}
                </span>
                <span className="ciq-ring-center__label">out of 100</span>
              </div>
            </div>

            <div className="ciq-dw-breakdown">
              <div className="ciq-dw-factor">
                <div className="ciq-dw-factor__label">Screen Time Influence</div>
                <div className="ciq-dw-factor__val tabular-nums">
                  {score.screenTimePoints} / 50 pts
                </div>
                <div className="ciq-dw-factor__rule">50 pts at ≤ 4h; -7.5 pts/hr above</div>
              </div>
              <div className="ciq-dw-factor">
                <div className="ciq-dw-factor__label">Habit Checklist Influence</div>
                <div className="ciq-dw-factor__val tabular-nums">{score.habitPoints} / 50 pts</div>
                <div className="ciq-dw-factor__rule">10 pts per checked daily habit</div>
              </div>
            </div>

            <div className="ciq-dw-disclaimer">
              <Info size={15} style={{ color: 'var(--accent-cyan)', flexShrink: 0, marginTop: '1px' }} />
              <span>
                This score is a simple self-reflection guide based on your entries above — it is
                not a clinical, medical, or scientific health assessment.
              </span>
            </div>
          </div>
        </Card>
      </section>

      {/* Habit Checklist + Personalized Recommendations */}
      <section className="ciq-dw-bottom">
        <Card>
          <CardHeader
            title="Daily Habit Checklist"
            subtitle="Check off habits you practiced today"
            action={
              <Badge variant={habitPct === 100 ? 'success' : 'cyan'}>
                {score.completedCount} / {score.totalHabits} done
              </Badge>
            }
          />

          <ProgressBar
            label="Habit completion progress"
            value={habitPct}
            valueLabel={`${habitPct}%`}
            tone={habitPct === 100 ? 'success' : 'cyan'}
          />

          <div className="ciq-habit-list">
            {WELLNESS_HABITS.map((habit) => {
              const checked = completedHabits.includes(habit.id);
              return (
                <button
                  key={habit.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  className={`ciq-habit-btn ${checked ? 'ciq-habit-btn--checked' : ''}`}
                  onClick={() => handleToggleHabit(habit.id)}
                >
                  <div className="ciq-habit-btn__left">
                    <span
                      style={{
                        color: checked ? 'var(--status-success)' : 'var(--text-muted)',
                        marginTop: '1px',
                      }}
                      aria-hidden="true"
                    >
                      {checked ? <CheckCircle2 size={19} /> : <Circle size={19} />}
                    </span>
                    <div>
                      <div className="ciq-habit-btn__title">{habit.label}</div>
                      <div className="ciq-habit-btn__hint">{habit.hint}</div>
                    </div>
                  </div>
                  <Badge variant={checked ? 'success' : 'default'}>
                    {checked ? '+10 pts' : 'Pending'}
                  </Badge>
                </button>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Personalized Recommendations"
            subtitle="Tailored from your screen time and habit entries"
            action={<Badge variant="accent" icon={<Lightbulb size={12} />}>{recommendations.length} tips</Badge>}
          />

          <div className="ciq-rec-list">
            {recommendations.map((rec) => (
              <article key={rec.id} className="ciq-rec-card">
                <div className="ciq-rec-card__top">
                  <span>{rec.title}</span>
                  <Badge variant={REC_BADGE[rec.priority]}>
                    {rec.priority === 'positive'
                      ? 'Strong'
                      : rec.priority === 'high'
                        ? 'Focus'
                        : 'Tip'}
                  </Badge>
                </div>
                <p className="ciq-rec-card__detail">{rec.detail}</p>
              </article>
            ))}
          </div>
        </Card>
      </section>

      {/* Weekly Screen Time Trend */}
      <Card>
        <CardHeader
          title="Weekly Screen-Time Overview"
          subtitle="7-day trend combining sample daily baseline with today's live entry"
          action={<Badge variant="cyan">6h Mindful Target</Badge>}
        />
        <div className="ciq-dw-chart-weekly">
          <ResponsiveContainer width="100%" height={245}>
            <AreaChart
              data={weeklyTrend}
              margin={{ top: 10, right: 14, left: -16, bottom: 0 }}
            >
              <defs>
                <linearGradient id="ciqDwTrendArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.36} />
                  <stop offset="60%" stopColor="#3b82f6" stopOpacity={0.14} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="rgba(148, 163, 184, 0.12)"
                strokeDasharray="4 4"
                vertical={false}
              />
              <XAxis
                dataKey="day"
                tick={{ fill: '#94a3b8', fontSize: 12 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tick={{ fill: '#94a3b8', fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                unit="h"
                domain={[0, 12]}
              />
              <Tooltip
                content={<WeeklyTooltip />}
                cursor={{ stroke: 'rgba(34, 211, 238, 0.35)', strokeWidth: 1.5 }}
              />
              <ReferenceLine
                y={6}
                stroke="#6366f1"
                strokeDasharray="5 5"
                strokeWidth={1.5}
              />
              <Area
                type="monotone"
                dataKey="hours"
                stroke="#22d3ee"
                strokeWidth={2.6}
                fillOpacity={1}
                fill="url(#ciqDwTrendArea)"
                activeDot={{ r: 6, fill: '#22d3ee', stroke: '#060913', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
