import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Coffee,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
} from 'lucide-react';
import {
  FOCUS_MODE_CONFIG,
  formatCountdown,
  type FocusMode,
} from '@campusiq/shared';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  PageHeader,
  ProgressBar,
  StatCard,
} from '../components/ui';
import { useFocusTimer } from '../context/FocusTimerContext';
import './focusTimer.css';

const MODE_ORDER: FocusMode[] = ['focus', 'short-break', 'long-break'];

function formatCompletedTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function FocusTimerPage() {
  const {
    mode,
    status,
    remainingSec,
    progressPct,
    daily,
    nextSuggestedMode,
    start,
    pause,
    resume,
    reset,
    switchMode,
    startNextSession,
  } = useFocusTimer();

  const activeMeta = FOCUS_MODE_CONFIG[mode];
  const nextMeta = FOCUS_MODE_CONFIG[nextSuggestedMode];

  const size = 276;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressPct / 100);

  const cycleCount = daily.completedFocusSessions % 4;
  const goalPct = Math.min(
    100,
    Math.round((daily.completedFocusSessions / daily.dailyGoalSessions) * 100)
  );
  const totalBreaks = daily.completedShortBreaks + daily.completedLongBreaks;

  const ringStroke =
    mode === 'focus'
      ? 'url(#ciqFocusGrad)'
      : mode === 'short-break'
        ? 'url(#ciqShortGrad)'
        : 'url(#ciqLongGrad)';

  return (
    <div className="ciq-ft">
      <PageHeader
        eyebrow="Deep Work Studio"
        eyebrowIcon={<Timer size={13} />}
        title="Focus Timer"
        subtitle="Ambient Pomodoro cadence engineered to protect deep concentration. Your timer keeps exact wall-clock time across navigation and page refreshes."
        actions={
          <Badge variant={status === 'running' ? 'cyan' : status === 'completed' ? 'success' : 'accent'}>
            {status === 'running'
              ? 'Session Active'
              : status === 'paused'
                ? 'Paused'
                : status === 'completed'
                  ? 'Completed'
                  : 'Ready'}
          </Badge>
        }
      />

      {/* Statistics Row */}
      <section className="ciq-grid-4" aria-label="Focus session statistics">
        <StatCard
          label="Completed Focus Sessions"
          value={String(daily.completedFocusSessions)}
          icon={<CheckCircle2 size={18} />}
          badge={<Badge variant="success">Today</Badge>}
          footerLeft="Daily goal"
          footerRight={`${daily.completedFocusSessions} / ${daily.dailyGoalSessions}`}
        />
        <StatCard
          label="Daily Focus Time"
          value={`${daily.totalFocusMinutes} min`}
          icon={<Clock size={18} />}
          badge={<Badge variant="cyan">{(daily.totalFocusMinutes / 60).toFixed(1)}h</Badge>}
          footerLeft="Deep work logged"
          footerRight="25m blocks"
        />
        <StatCard
          label="Breaks Taken"
          value={String(totalBreaks)}
          icon={<Coffee size={18} />}
          badge={<Badge variant="accent">Recovery</Badge>}
          footerLeft="Short / Long"
          footerRight={`${daily.completedShortBreaks} / ${daily.completedLongBreaks}`}
        />
        <StatCard
          label="Cycle Toward Long Break"
          value={`${cycleCount} / 4`}
          icon={<Flame size={18} />}
          badge={<Badge variant="warning">Pomodoro</Badge>}
          footerLeft="Next break type"
          footerRight={
            daily.completedFocusSessions > 0 && cycleCount === 0 ? 'Long Break' : 'Short Break'
          }
        />
      </section>

      {/* Hero Timer + Daily Summary */}
      <section className="ciq-ft-main">
        <Card className={`ciq-ft-hero ciq-ft-hero--${mode}`}>
          {/* Mode Switcher */}
          <div className="ciq-ft-modes" role="tablist" aria-label="Timer mode">
            {MODE_ORDER.map((m) => {
              const meta = FOCUS_MODE_CONFIG[m];
              const isActive = m === mode;
              return (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`ciq-ft-mode-btn ${isActive ? 'ciq-ft-mode-btn--active' : ''}`}
                  onClick={() => switchMode(m)}
                >
                  {meta.shortLabel} · {Math.round(meta.durationSeconds / 60)}m
                </button>
              );
            })}
          </div>

          {/* Circular Countdown */}
          <div className="ciq-ft-ring-wrap">
            <svg
              className="ciq-ft-ring-svg"
              width="100%"
              height="100%"
              viewBox={`0 0 ${size} ${size}`}
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="ciqFocusGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#22d3ee" />
                  <stop offset="50%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#7c3aed" />
                </linearGradient>
                <linearGradient id="ciqShortGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#34d399" />
                  <stop offset="100%" stopColor="#22d3ee" />
                </linearGradient>
                <linearGradient id="ciqLongGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#8b5cf6" />
                  <stop offset="100%" stopColor="#22d3ee" />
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
                stroke={ringStroke}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{ transition: 'stroke-dashoffset 280ms linear' }}
              />
            </svg>

            <div className="ciq-ft-ring-center">
              <span className="ciq-ft-mode-label">
                {status === 'running' && <span className="ciq-status-dot ciq-status-dot--ok" />}
                <span>{activeMeta.label}</span>
              </span>
              <time
                className="ciq-ft-clock tabular-nums"
                data-testid="focus-countdown"
                aria-live="off"
              >
                {formatCountdown(remainingSec)}
              </time>
              <span className="ciq-ft-status-sub">
                Session #{daily.completedFocusSessions + 1} · {activeMeta.description}
              </span>
            </div>
          </div>

          {/* 4-Session Pomodoro Cycle Dots */}
          <div className="ciq-ft-cycle-dots" aria-label={`Cycle progress: ${cycleCount} of 4`}>
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={`ciq-ft-dot ${idx < cycleCount ? 'ciq-ft-dot--filled' : ''}`}
              />
            ))}
          </div>

          {/* Completion Prompt */}
          {status === 'completed' && (
            <div className="ciq-ft-complete-banner" role="status">
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--status-success)' }}>
                  {activeMeta.label} Complete
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Recommended next: {nextMeta.label} ({Math.round(nextMeta.durationSeconds / 60)} min)
                </div>
              </div>
              <Button
                variant="primary"
                size="sm"
                rightIcon={<ArrowRight size={14} />}
                onClick={startNextSession}
              >
                Start {nextMeta.shortLabel}
              </Button>
            </div>
          )}

          {/* Controls */}
          <div className="ciq-ft-controls">
            {status === 'idle' && (
              <Button variant="primary" size="lg" leftIcon={<Play size={17} />} onClick={start}>
                Start
              </Button>
            )}

            {status === 'running' && (
              <Button variant="secondary" size="lg" leftIcon={<Pause size={17} />} onClick={pause}>
                Pause
              </Button>
            )}

            {status === 'paused' && (
              <Button variant="primary" size="lg" leftIcon={<Play size={17} />} onClick={resume}>
                Resume
              </Button>
            )}

            {status === 'completed' && (
              <Button variant="secondary" size="lg" leftIcon={<Play size={17} />} onClick={start}>
                Restart {activeMeta.shortLabel}
              </Button>
            )}

            <Button variant="outline" size="lg" leftIcon={<RotateCcw size={16} />} onClick={reset}>
              Reset
            </Button>
          </div>
        </Card>

        {/* Daily Focus Summary */}
        <Card>
          <CardHeader
            title="Daily Focus Summary"
            subtitle="Session history and daily deep-work goal"
            action={
              <Badge variant="cyan" icon={<Sparkles size={12} />}>
                {daily.date}
              </Badge>
            }
          />

          <ProgressBar
            label={`Daily Goal (${daily.completedFocusSessions} of ${daily.dailyGoalSessions} focus sessions)`}
            value={goalPct}
            valueLabel={`${goalPct}%`}
            tone={goalPct >= 100 ? 'success' : 'brand'}
          />

          <div
            style={{
              marginTop: '1.15rem',
              paddingTop: '1rem',
              borderTop: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Completed Sessions Today
            </div>

            {daily.sessions.length === 0 ? (
              <div
                style={{
                  marginTop: '0.75rem',
                  padding: '1.25rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px dashed var(--border-default)',
                  color: 'var(--text-muted)',
                  fontSize: '0.84rem',
                  textAlign: 'center',
                }}
              >
                No completed sessions yet today. Start a 25-minute focus block to begin logging.
              </div>
            ) : (
              <div className="ciq-ft-log">
                {daily.sessions.map((entry) => (
                  <div key={entry.id} className="ciq-ft-log-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Badge variant={entry.mode === 'focus' ? 'accent' : 'cyan'}>
                        {FOCUS_MODE_CONFIG[entry.mode].shortLabel}
                      </Badge>
                      <span className="tabular-nums" style={{ fontWeight: 600 }}>
                        {entry.durationMinutes} min
                      </span>
                    </div>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.76rem' }}>
                      {formatCompletedTime(entry.completedAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </section>
    </div>
  );
}
