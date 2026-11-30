import { useEffect, useState, type ReactNode } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  Lock,
  Moon,
  ShieldCheck,
  Sparkles,
  Timer,
  Trophy,
  X,
} from 'lucide-react';
import {
  STUDY_MILESTONES,
  type AchievementId,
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
import { useAchievements } from '../context/AchievementsContext';
import './achievements.css';

type BadgeFilter = 'all' | 'unlocked' | 'locked';

const BADGE_ICONS: Record<AchievementId, ReactNode> = {
  'first-focus': <Timer size={20} />,
  'assignment-crusher': <ClipboardCheck size={20} />,
  'streak-3': <Flame size={20} />,
  'night-owl': <Moon size={20} />,
  'study-master': <BookOpen size={20} />,
  'attendance-champion': <ShieldCheck size={20} />,
};

function formatUnlockDate(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function AchievementsPage() {
  const {
    achievements,
    metrics,
    totalXp,
    currentMilestone,
    nextMilestone,
    nextAchievement,
    unlockedCount,
    recentCelebration,
    dismissCelebration,
    refreshAchievements,
  } = useAchievements();

  const [filter, setFilter] = useState<BadgeFilter>('all');

  // Ensure latest cross-module metrics are evaluated whenever page opens
  useEffect(() => {
    refreshAchievements();
  }, [refreshAchievements]);

  const filteredBadges = achievements.filter((item) => {
    if (filter === 'unlocked') return item.unlocked;
    if (filter === 'locked') return !item.unlocked;
    return true;
  });

  const overallCompletionPct =
    achievements.length > 0 ? Math.round((unlockedCount / achievements.length) * 100) : 0;

  const milestoneMaxXp = nextMilestone?.minXp ?? STUDY_MILESTONES[STUDY_MILESTONES.length - 1]!.minXp;
  const milestonePct =
    nextMilestone === null
      ? 100
      : Math.min(100, Math.round((totalXp / milestoneMaxXp) * 100));

  return (
    <div className="ciq-ach">
      <PageHeader
        eyebrow="CampusIQ Gamification"
        eyebrowIcon={<Trophy size={13} />}
        title="Achievements & Milestones"
        subtitle="Milestones unlock automatically from your real Focus Timer sessions, Assignments, Study Planner tasks, and Attendance standing."
        actions={
          <Badge variant="cyan" icon={<Award size={13} />}>
            {currentMilestone.label} · {totalXp} XP
          </Badge>
        }
      />

      {/* Tasteful Celebratory Animation Banner */}
      {recentCelebration && (
        <section className="ciq-ach-celebration" role="status" aria-label="Achievement unlocked celebration">
          <div className="ciq-ach-celebration__left">
            <div className="ciq-ach-celebration__emblem" aria-hidden="true">
              <Trophy size={22} />
            </div>
            <div>
              <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--accent-cyan)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Achievement Unlocked
              </div>
              <div style={{ fontSize: '1.02rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                {recentCelebration.title} · +{recentCelebration.xp} XP
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {recentCelebration.description}
              </div>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Dismiss celebration"
            leftIcon={<X size={14} />}
            onClick={dismissCelebration}
          >
            Dismiss
          </Button>
        </section>
      )}

      {/* Gamification Counters */}
      <section className="ciq-grid-4" aria-label="Gamification counters">
        <StatCard
          label="Daily Study Streak"
          value={`${metrics.streakDays} ${metrics.streakDays === 1 ? 'day' : 'days'}`}
          icon={<Flame size={18} />}
          badge={<Badge variant={metrics.streakDays >= 3 ? 'success' : 'accent'}>Active</Badge>}
          footerLeft="Consecutive days"
          footerRight="3d unlocks badge"
        />
        <StatCard
          label="Completed Assignments"
          value={String(metrics.completedAssignments)}
          icon={<ClipboardCheck size={18} />}
          badge={<Badge variant="cyan">Tracked</Badge>}
          footerLeft="Assignment Manager"
          footerRight="3 unlocks Crusher"
        />
        <StatCard
          label="Focus Sessions"
          value={String(metrics.totalFocusSessions)}
          icon={<Timer size={18} />}
          badge={<Badge variant="accent">Lifetime</Badge>}
          footerLeft="Focus Timer"
          footerRight="25m sessions"
        />
        <StatCard
          label="Badges Unlocked"
          value={`${unlockedCount} / ${achievements.length}`}
          icon={<Trophy size={18} />}
          badge={<Badge variant="success">{overallCompletionPct}%</Badge>}
          footerLeft="Total XP earned"
          footerRight={`${totalXp} XP`}
        />
      </section>

      {/* Study Milestones & Progress Toward Next Achievement */}
      <section className="ciq-ach-mid">
        <Card>
          <CardHeader
            title="Study Milestones"
            subtitle="Rank progression driven by unlocked achievements"
            action={<Badge variant="accent">{currentMilestone.label}</Badge>}
          />

          <ProgressBar
            label={
              nextMilestone
                ? `${totalXp} / ${nextMilestone.minXp} XP to ${nextMilestone.label}`
                : 'Maximum CampusIQ rank achieved'
            }
            value={milestonePct}
            valueLabel={`${totalXp} XP`}
            tone="cyan"
          />

          <div className="ciq-milestones-track">
            {STUDY_MILESTONES.map((step) => {
              const reached = totalXp >= step.minXp;
              return (
                <div
                  key={step.label}
                  className={`ciq-milestone-step ${reached ? 'ciq-milestone-step--reached' : ''}`}
                >
                  <span className="ciq-milestone-step__name">{step.label}</span>
                  <span className="ciq-milestone-step__xp tabular-nums">
                    {step.minXp} XP {reached ? '✓' : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Next Achievement Progress"
            subtitle="Closest locked badge to unlock next"
            action={
              nextAchievement ? (
                <Badge variant="warning">+{nextAchievement.xp} XP</Badge>
              ) : (
                <Badge variant="success">100% Complete</Badge>
              )
            }
          />

          {nextAchievement ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                <div className="ciq-badge-emblem ciq-badge-emblem--locked" aria-hidden="true">
                  {BADGE_ICONS[nextAchievement.id]}
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>
                    {nextAchievement.title}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {nextAchievement.conditionLabel}
                  </div>
                </div>
              </div>

              <ProgressBar
                label={nextAchievement.remainingText}
                value={nextAchievement.progressPct}
                valueLabel={`${nextAchievement.currentValue} / ${nextAchievement.targetValue} ${nextAchievement.unitLabel}`}
                tone="brand"
              />
            </div>
          ) : (
            <div style={{ fontSize: '0.88rem', color: 'var(--status-success)' }}>
              Every CampusIQ achievement badge is unlocked!
            </div>
          )}
        </Card>
      </section>

      {/* Achievement Badges Grid */}
      <Card>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.85rem',
            marginBottom: '1rem',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.08rem' }}>Achievement Badges</h2>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Live completion status across Focus, Assignments, Study Planner, and Attendance
            </p>
          </div>

          <div className="ciq-tabs" role="tablist" aria-label="Filter achievement badges">
            {(
              [
                ['all', `All (${achievements.length})`],
                ['unlocked', `Unlocked (${unlockedCount})`],
                ['locked', `Locked (${achievements.length - unlockedCount})`],
              ] as Array<[BadgeFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                className={`ciq-tab ${filter === key ? 'ciq-tab--active' : ''}`}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="ciq-badges-grid">
          {filteredBadges.map((badge) => (
            <article
              key={badge.id}
              className={`ciq-badge-card ${
                badge.unlocked ? 'ciq-badge-card--unlocked' : 'ciq-badge-card--locked'
              }`}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className="ciq-badge-card__top">
                  <div style={{ display: 'flex', gap: '0.8rem', minWidth: 0 }}>
                    <div
                      className={`ciq-badge-emblem ${
                        badge.unlocked
                          ? 'ciq-badge-emblem--unlocked'
                          : 'ciq-badge-emblem--locked'
                      }`}
                      aria-hidden="true"
                    >
                      {badge.unlocked ? BADGE_ICONS[badge.id] : <Lock size={18} />}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <h3 className="ciq-badge-card__title">{badge.title}</h3>
                      <p className="ciq-badge-card__desc">{badge.description}</p>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <Badge
                    variant={badge.unlocked ? 'success' : 'default'}
                    icon={badge.unlocked ? <CheckCircle2 size={12} /> : <Lock size={11} />}
                  >
                    {badge.unlocked ? 'Unlocked' : 'Locked'}
                  </Badge>
                  <Badge variant="accent" icon={<Sparkles size={11} />}>
                    +{badge.xp} XP
                  </Badge>
                  <Badge variant="cyan">{badge.category}</Badge>
                </div>

                <div className="ciq-badge-condition">
                  <strong>Unlock condition:</strong> {badge.conditionLabel}
                </div>
              </div>

              <ProgressBar
                label={
                  badge.unlocked
                    ? `Unlocked ${formatUnlockDate(badge.unlockedAt)}`
                    : badge.remainingText
                }
                value={badge.progressPct}
                valueLabel={
                  badge.unlocked
                    ? '100%'
                    : `${badge.currentValue} / ${badge.targetValue} ${badge.unitLabel}`
                }
                tone={badge.unlocked ? 'success' : 'brand'}
                size="sm"
              />
            </article>
          ))}
        </div>
      </Card>
    </div>
  );
}
