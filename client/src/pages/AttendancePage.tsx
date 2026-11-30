import { useEffect, useMemo, useState } from 'react';
import {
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
  AlertTriangle,
  Calculator,
  CalendarCheck2,
  CheckCircle2,
  Minus,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  analyzeAttendance,
  validateAttendanceInput,
  type AttendanceInput,
  type AttendanceStatus,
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
  type ProgressTone,
} from '../components/ui';
import {
  loadAttendanceFromStorage,
  saveAttendanceToStorage,
} from '../utils/attendanceStorage';
import './attendance.css';

interface RawAttendanceForm {
  totalClasses: string;
  attendedClasses: string;
  targetPercentage: string;
  upcomingClasses: string;
  tomorrowClasses: number;
}

const STATUS_BADGE_VARIANT: Record<AttendanceStatus, BadgeVariant> = {
  safe: 'success',
  warning: 'warning',
  critical: 'danger',
  empty: 'default',
};

const STATUS_PROGRESS_TONE: Record<AttendanceStatus, ProgressTone> = {
  safe: 'success',
  warning: 'warning',
  critical: 'danger',
  empty: 'brand',
};

function parseWholeNumber(raw: string): number {
  if (raw.trim() === '') return Number.NaN;
  return Number(raw);
}

function AttendanceGauge({
  percentage,
  targetPercentage,
  status,
  statusLabel,
}: {
  percentage: number | null;
  targetPercentage: number;
  status: AttendanceStatus;
  statusLabel: string;
}) {
  const radius = 92;
  const strokeWidth = 14;
  const cx = 122;
  const cy = 114;
  const semiCircumference = Math.PI * radius;

  const pct = percentage === null ? 0 : Math.min(100, Math.max(0, percentage));
  const dashOffset = semiCircumference * (1 - pct / 100);

  // Target tick coordinates along the semicircle (180deg left -> 0deg right)
  const targetRatio = Math.min(100, Math.max(0, targetPercentage)) / 100;
  const angleRad = Math.PI * (1 - targetRatio);
  const innerR = radius - strokeWidth / 2 - 4;
  const outerR = radius + strokeWidth / 2 + 4;
  const tickX1 = cx + innerR * Math.cos(angleRad);
  const tickY1 = cy - innerR * Math.sin(angleRad);
  const tickX2 = cx + outerR * Math.cos(angleRad);
  const tickY2 = cy - outerR * Math.sin(angleRad);

  const arcStroke =
    status === 'safe'
      ? 'url(#ciqGaugeSafe)'
      : status === 'warning'
        ? '#fbbf24'
        : status === 'critical'
          ? '#f87171'
          : 'rgba(148, 163, 184, 0.35)';

  return (
    <div className="ciq-gauge-box" role="img" aria-label={`Attendance gauge ${percentage ?? 0}%`}>
      <svg width="244" height="132" viewBox="0 0 244 132">
        <defs>
          <linearGradient id="ciqGaugeSafe" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="55%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#34d399" />
          </linearGradient>
        </defs>

        {/* Track */}
        <path
          d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke="rgba(148, 163, 184, 0.16)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />

        {/* Active Value Arc */}
        {percentage !== null && (
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke={arcStroke}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={semiCircumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        )}

        {/* Target Threshold Marker */}
        <line
          x1={tickX1}
          y1={tickY1}
          x2={tickX2}
          y2={tickY2}
          stroke="#f8fafc"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>

      <div className="ciq-gauge-center">
        <span className="ciq-gauge-value tabular-nums">
          {percentage === null ? '—' : `${percentage.toFixed(1)}%`}
        </span>
        <Badge variant={STATUS_BADGE_VARIANT[status]}>{statusLabel}</Badge>
        <span className="ciq-gauge-caption tabular-nums">Target marker: {targetPercentage}%</span>
      </div>
    </div>
  );
}

interface ProjectionChartPoint {
  name: string;
  value: number;
  fill: string;
}

function ProjectionTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: ProjectionChartPoint }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="ciq-chart-tooltip">
      <div className="ciq-chart-tooltip__day">{item.name}</div>
      <div className="ciq-chart-tooltip__row tabular-nums">{item.value.toFixed(1)}%</div>
    </div>
  );
}

function loadInitialForm(): RawAttendanceForm {
  const saved = loadAttendanceFromStorage();
  return {
    totalClasses: String(saved.totalClasses),
    attendedClasses: String(saved.attendedClasses),
    targetPercentage: String(saved.targetPercentage),
    upcomingClasses: String(saved.upcomingClasses),
    tomorrowClasses: saved.tomorrowClasses ?? 4,
  };
}

export function AttendancePage() {
  const { pushToast } = useToast();
  const [form, setForm] = useState<RawAttendanceForm>(loadInitialForm);

  const parsedInput: AttendanceInput = useMemo(
    () => ({
      totalClasses: parseWholeNumber(form.totalClasses),
      attendedClasses: parseWholeNumber(form.attendedClasses),
      targetPercentage: parseWholeNumber(form.targetPercentage),
      upcomingClasses: parseWholeNumber(form.upcomingClasses),
      tomorrowClasses: form.tomorrowClasses,
    }),
    [form]
  );

  const validation = useMemo(() => validateAttendanceInput(parsedInput), [parsedInput]);

  useEffect(() => {
    if (validation.valid) {
      saveAttendanceToStorage(parsedInput);
    }
  }, [validation.valid, parsedInput]);

  const analysis = useMemo(() => {
    if (!validation.valid) {
      // Fall back to sanitized defaults only for non-crashing display while showing exact validation errors
      const safeTotal = Number.isInteger(parsedInput.totalClasses) && parsedInput.totalClasses >= 0 ? parsedInput.totalClasses : 0;
      const safeAttended =
        Number.isInteger(parsedInput.attendedClasses) && parsedInput.attendedClasses >= 0
          ? Math.min(parsedInput.attendedClasses, safeTotal)
          : 0;
      const safeTarget =
        Number.isFinite(parsedInput.targetPercentage) &&
        parsedInput.targetPercentage >= 1 &&
        parsedInput.targetPercentage <= 100
          ? parsedInput.targetPercentage
          : 75;
      const safeUpcoming =
        Number.isInteger(parsedInput.upcomingClasses) && parsedInput.upcomingClasses >= 0
          ? parsedInput.upcomingClasses
          : 0;

      return analyzeAttendance({
        totalClasses: safeTotal,
        attendedClasses: safeAttended,
        targetPercentage: safeTarget,
        upcomingClasses: safeUpcoming,
        tomorrowClasses: form.tomorrowClasses,
      });
    }

    return analyzeAttendance(parsedInput);
  }, [validation.valid, parsedInput, form.tomorrowClasses]);

  const chartData: ProjectionChartPoint[] = useMemo(() => {
    const current = analysis.currentPercentage ?? 0;
    const attendAll = analysis.projectedIfAttendAll ?? 0;
    const missAll = analysis.projectedIfMissAll ?? 0;

    return [
      { name: 'Current', value: current, fill: '#3b82f6' },
      { name: 'Attend Upcoming', value: attendAll, fill: '#22d3ee' },
      { name: 'Miss Upcoming', value: missAll, fill: '#f59e0b' },
    ];
  }, [analysis]);

  const applyPreset = (preset: 'safe' | 'warning' | 'critical') => {
    if (preset === 'safe') {
      setForm({
        totalClasses: '50',
        attendedClasses: '41',
        targetPercentage: '75',
        upcomingClasses: '5',
        tomorrowClasses: 4,
      });
    } else if (preset === 'warning') {
      setForm({
        totalClasses: '40',
        attendedClasses: '31',
        targetPercentage: '75',
        upcomingClasses: '4',
        tomorrowClasses: 4,
      });
    } else {
      setForm({
        totalClasses: '50',
        attendedClasses: '33',
        targetPercentage: '75',
        upcomingClasses: '6',
        tomorrowClasses: 4,
      });
    }
    pushToast({
      title: 'Scenario Loaded',
      description: `Loaded ${preset} attendance scenario values.`,
      variant: 'info',
      durationMs: 2200,
    });
  };

  const handleFieldChange = (field: keyof Omit<RawAttendanceForm, 'tomorrowClasses'>, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const bannerClass =
    analysis.status === 'safe'
      ? 'ciq-status-banner ciq-status-banner--safe'
      : analysis.status === 'warning'
        ? 'ciq-status-banner ciq-status-banner--warning'
        : analysis.status === 'critical'
          ? 'ciq-status-banner ciq-status-banner--critical'
          : 'ciq-status-banner';

  return (
    <div className="ciq-att">
      <PageHeader
        eyebrow="Module 5 · Predictive Attendance Engine"
        eyebrowIcon={<CalendarCheck2 size={13} />}
        title="Attendance Intelligence"
        subtitle="Analyze your live eligibility standing, calculate exact recovery or skip margins, and simulate tomorrow's schedule before deciding."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => applyPreset('warning')}>
              Borderline Demo
            </Button>
            <Button variant="secondary" size="sm" onClick={() => applyPreset('critical')}>
              At-Risk Demo
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RotateCcw size={14} />}
              onClick={() => applyPreset('safe')}
            >
              Reset
            </Button>
          </>
        }
      />

      {/* Top Row: Inputs + Visual Gauge */}
      <section className="ciq-att-top">
        <Card>
          <CardHeader
            title="Attendance Parameters"
            subtitle="Enter your current semester figures to calculate live projections"
            action={
              <Badge variant={validation.valid ? 'cyan' : 'danger'}>
                {validation.valid ? 'Live Sync' : 'Check Inputs'}
              </Badge>
            }
          />

          <div className="ciq-form-grid">
            <div className="ciq-field">
              <label htmlFor="att-total" className="ciq-field__label">
                <span>Total classes conducted</span>
                <span className="ciq-field__hint">Min 0</span>
              </label>
              <input
                id="att-total"
                type="number"
                min={0}
                step={1}
                className={`ciq-input ${validation.errors.totalClasses ? 'ciq-input--error' : ''}`}
                value={form.totalClasses}
                onChange={(e) => handleFieldChange('totalClasses', e.target.value)}
              />
              {validation.errors.totalClasses && (
                <span className="ciq-field__error" role="alert">
                  {validation.errors.totalClasses}
                </span>
              )}
            </div>

            <div className="ciq-field">
              <label htmlFor="att-attended" className="ciq-field__label">
                <span>Classes attended</span>
                <span className="ciq-field__hint">0 – Total</span>
              </label>
              <input
                id="att-attended"
                type="number"
                min={0}
                step={1}
                className={`ciq-input ${validation.errors.attendedClasses ? 'ciq-input--error' : ''}`}
                value={form.attendedClasses}
                onChange={(e) => handleFieldChange('attendedClasses', e.target.value)}
              />
              {validation.errors.attendedClasses && (
                <span className="ciq-field__error" role="alert">
                  {validation.errors.attendedClasses}
                </span>
              )}
            </div>

            <div className="ciq-field">
              <label htmlFor="att-target" className="ciq-field__label">
                <span>Target attendance (%)</span>
                <span className="ciq-field__hint">1% – 100%</span>
              </label>
              <input
                id="att-target"
                type="number"
                min={1}
                max={100}
                step={1}
                className={`ciq-input ${validation.errors.targetPercentage ? 'ciq-input--error' : ''}`}
                value={form.targetPercentage}
                onChange={(e) => handleFieldChange('targetPercentage', e.target.value)}
              />
              {validation.errors.targetPercentage && (
                <span className="ciq-field__error" role="alert">
                  {validation.errors.targetPercentage}
                </span>
              )}
            </div>

            <div className="ciq-field">
              <label htmlFor="att-upcoming" className="ciq-field__label">
                <span>Upcoming classes</span>
                <span className="ciq-field__hint">Next window</span>
              </label>
              <input
                id="att-upcoming"
                type="number"
                min={0}
                step={1}
                className={`ciq-input ${validation.errors.upcomingClasses ? 'ciq-input--error' : ''}`}
                value={form.upcomingClasses}
                onChange={(e) => handleFieldChange('upcomingClasses', e.target.value)}
              />
              {validation.errors.upcomingClasses && (
                <span className="ciq-field__error" role="alert">
                  {validation.errors.upcomingClasses}
                </span>
              )}
            </div>
          </div>

          <div className="ciq-preset-row">
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Quick target presets:
            </span>
            <div className="ciq-chip-group">
              {['75', '80', '85', '90'].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  className={`ciq-chip-btn ${
                    form.targetPercentage === pct ? 'ciq-chip-btn--active' : ''
                  }`}
                  onClick={() => handleFieldChange('targetPercentage', pct)}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Visual Attendance Gauge"
            subtitle="Standing relative to institutional threshold"
            action={
              <Badge
                variant={STATUS_BADGE_VARIANT[analysis.status]}
                icon={
                  analysis.status === 'safe' ? (
                    <ShieldCheck size={12} />
                  ) : (
                    <ShieldAlert size={12} />
                  )
                }
              >
                {analysis.statusLabel}
              </Badge>
            }
          />

          <div className="ciq-gauge-wrap">
            <AttendanceGauge
              percentage={analysis.currentPercentage}
              targetPercentage={analysis.targetPercentage}
              status={analysis.status}
              statusLabel={analysis.statusLabel}
            />

            <div className={bannerClass}>
              {analysis.status === 'safe' ? (
                <CheckCircle2
                  size={18}
                  style={{ color: 'var(--status-success)', flexShrink: 0, marginTop: '1px' }}
                />
              ) : (
                <AlertTriangle
                  size={18}
                  style={{
                    color:
                      analysis.status === 'critical'
                        ? 'var(--status-danger)'
                        : 'var(--status-warning)',
                    flexShrink: 0,
                    marginTop: '1px',
                  }}
                />
              )}
              <span>{analysis.statusExplanation}</span>
            </div>
          </div>
        </Card>
      </section>

      {/* Core Intelligence Metrics */}
      <section className="ciq-grid-4" aria-label="Attendance calculations">
        <StatCard
          label="Current Attendance"
          value={
            analysis.currentPercentage === null ? '—' : `${analysis.currentPercentage.toFixed(1)}%`
          }
          icon={<Calculator size={18} />}
          badge={<Badge variant={STATUS_BADGE_VARIANT[analysis.status]}>{analysis.statusLabel}</Badge>}
          footerLeft="Attended / Total"
          footerRight={
            validation.valid
              ? `${parsedInput.attendedClasses} / ${parsedInput.totalClasses}`
              : 'Fix input'
          }
        />

        <StatCard
          label="Classes Required for Target"
          value={
            analysis.targetImpossible
              ? 'N/A'
              : analysis.classesRequired === 0
                ? '0'
                : String(analysis.classesRequired)
          }
          icon={<TrendingUp size={18} />}
          badge={
            analysis.targetImpossible ? (
              <Badge variant="danger">Impossible</Badge>
            ) : analysis.classesRequired === 0 ? (
              <Badge variant="success">Target Met</Badge>
            ) : (
              <Badge variant="warning">Consecutive</Badge>
            )
          }
          footerLeft={analysis.targetImpossible ? '100% locked out' : `To reach ${analysis.targetPercentage}%`}
          footerRight={analysis.impossibleReason ? 'Missed ≥ 1' : 'Attend straight'}
        />

        <StatCard
          label="Max Future Missable"
          value={
            analysis.maxMissableUnlimited
              ? '∞'
              : String(analysis.maxMissable ?? 0)
          }
          icon={<TrendingDown size={18} />}
          badge={
            <Badge variant={(analysis.maxMissable ?? 0) > 1 ? 'cyan' : 'warning'}>
              {(analysis.maxMissable ?? 0) > 0 ? 'Skip Buffer' : 'No Buffer'}
            </Badge>
          }
          footerLeft="Without falling below"
          footerRight={`${analysis.targetPercentage}%`}
        />

        <StatCard
          label="Upcoming Window Impact"
          value={
            analysis.projectedIfAttendAll === null
              ? '—'
              : `${analysis.projectedIfAttendAll.toFixed(1)}%`
          }
          icon={<Sparkles size={18} />}
          badge={<Badge variant="accent">If all attended</Badge>}
          footerLeft="If all missed"
          footerRight={
            analysis.projectedIfMissAll === null
              ? '—'
              : `${analysis.projectedIfMissAll.toFixed(1)}%`
          }
        />
      </section>

      {/* Upcoming Projections Chart & Breakdown */}
      <section className="ciq-att-mid">
        <Card>
          <CardHeader
            title="Upcoming Class Projection"
            subtitle={`Comparing Current vs Attending or Missing all ${
              Number.isInteger(parsedInput.upcomingClasses) && parsedInput.upcomingClasses >= 0
                ? parsedInput.upcomingClasses
                : 0
            } upcoming classes`}
            action={<Badge variant="cyan">Target {analysis.targetPercentage}%</Badge>}
          />
          <div className="ciq-att-chart">
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={chartData} margin={{ top: 12, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid
                  stroke="rgba(148, 163, 184, 0.12)"
                  strokeDasharray="4 4"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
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
                  unit="%"
                  domain={[0, 100]}
                />
                <Tooltip content={<ProjectionTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.06)' }} />
                <ReferenceLine
                  y={analysis.targetPercentage}
                  stroke="#22d3ee"
                  strokeDasharray="5 5"
                  strokeWidth={1.75}
                />
                <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={56}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Projected Outcomes"
            subtitle="Exact boundary forecast for upcoming sessions"
          />
          <div className="ciq-proj-cards">
            <div className="ciq-proj-box">
              <div className="ciq-proj-box__top">
                <span className="ciq-proj-box__title">If you attend all upcoming classes</span>
                <span className="ciq-proj-box__val tabular-nums">
                  {analysis.projectedIfAttendAll === null
                    ? '—'
                    : `${analysis.projectedIfAttendAll.toFixed(1)}%`}
                </span>
              </div>
              <ProgressBar
                value={analysis.projectedIfAttendAll ?? 0}
                tone="cyan"
                size="sm"
                label="Best-case trajectory"
                valueLabel={
                  analysis.projectedIfAttendAll === null
                    ? '—'
                    : `${analysis.projectedIfAttendAll.toFixed(1)}%`
                }
              />
            </div>

            <div className="ciq-proj-box">
              <div className="ciq-proj-box__top">
                <span className="ciq-proj-box__title">If you miss all upcoming classes</span>
                <span className="ciq-proj-box__val tabular-nums">
                  {analysis.projectedIfMissAll === null
                    ? '—'
                    : `${analysis.projectedIfMissAll.toFixed(1)}%`}
                </span>
              </div>
              <ProgressBar
                value={analysis.projectedIfMissAll ?? 0}
                tone={
                  (analysis.projectedIfMissAll ?? 0) >= analysis.targetPercentage
                    ? 'success'
                    : 'danger'
                }
                size="sm"
                label="Worst-case trajectory"
                valueLabel={
                  analysis.projectedIfMissAll === null
                    ? '—'
                    : `${analysis.projectedIfMissAll.toFixed(1)}%`
                }
              />
            </div>
          </div>
        </Card>
      </section>

      {/* Unique Feature: Tomorrow Simulator */}
      <Card>
        <CardHeader
          title="Tomorrow Simulator"
          subtitle="Preview how tomorrow's attendance decisions shift your percentage and standing"
          action={
            <div className="ciq-tomorrow-controls">
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Classes tomorrow:
              </span>
              <button
                type="button"
                className="ciq-stepper-btn"
                aria-label="Decrease classes tomorrow"
                disabled={form.tomorrowClasses <= 1}
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    tomorrowClasses: Math.max(1, prev.tomorrowClasses - 1),
                  }))
                }
              >
                <Minus size={14} />
              </button>
              <span
                className="tabular-nums"
                style={{ minWidth: '1.5rem', textAlign: 'center', fontWeight: 700 }}
                data-testid="tomorrow-count"
              >
                {form.tomorrowClasses}
              </span>
              <button
                type="button"
                className="ciq-stepper-btn"
                aria-label="Increase classes tomorrow"
                disabled={form.tomorrowClasses >= 16}
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    tomorrowClasses: Math.min(16, prev.tomorrowClasses + 1),
                  }))
                }
              >
                <Plus size={14} />
              </button>
            </div>
          }
        />

        <div className="ciq-tomorrow-grid">
          {analysis.tomorrowScenarios.map((scenario) => {
            const deltaText =
              scenario.deltaPercentage === null
                ? '—'
                : `${scenario.deltaPercentage >= 0 ? '+' : ''}${scenario.deltaPercentage.toFixed(1)}%`;

            return (
              <article
                key={scenario.id}
                className={`ciq-scenario-card ${
                  !scenario.available ? 'ciq-scenario-card--disabled' : ''
                }`}
              >
                <div className="ciq-scenario-card__top">
                  <div>
                    <div className="ciq-scenario-card__title">{scenario.label}</div>
                    <div className="ciq-scenario-card__desc">
                      {scenario.available ? scenario.description : scenario.unavailableReason}
                    </div>
                  </div>
                  <Badge variant={STATUS_BADGE_VARIANT[scenario.status]}>
                    {scenario.available
                      ? scenario.status === 'safe'
                        ? 'Safe'
                        : scenario.status === 'warning'
                          ? 'Warning'
                          : 'Critical'
                      : 'N/A'}
                  </Badge>
                </div>

                <div className="ciq-scenario-card__metric">
                  <span className="ciq-scenario-card__pct tabular-nums">
                    {scenario.projectedPercentage === null
                      ? '—'
                      : `${scenario.projectedPercentage.toFixed(1)}%`}
                  </span>
                  {scenario.available && (
                    <Badge
                      variant={
                        (scenario.deltaPercentage ?? 0) > 0
                          ? 'success'
                          : (scenario.deltaPercentage ?? 0) === 0
                            ? 'default'
                            : 'danger'
                      }
                    >
                      <span className="tabular-nums">{deltaText}</span>
                    </Badge>
                  )}
                </div>

                <ProgressBar
                  value={scenario.projectedPercentage ?? 0}
                  tone={STATUS_PROGRESS_TONE[scenario.status]}
                  size="sm"
                  label={`vs ${analysis.targetPercentage}% target`}
                  valueLabel={
                    scenario.projectedPercentage === null
                      ? '—'
                      : `${scenario.projectedPercentage.toFixed(1)}%`
                  }
                />
              </article>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
