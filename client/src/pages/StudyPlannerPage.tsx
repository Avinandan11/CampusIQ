import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BookMarked,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  addDaysIso,
  createDefaultStudyPlannerState,
  formatIsoDateLocal,
  formatShortDayLabel,
  generateStudySchedule,
  pickSubjectColor,
  summarizeStudyPlan,
  validateSubjectDraft,
  type PreferredStudyTime,
  type StudyPlannerState,
  type StudySubject,
  type StudyTask,
  type StudyTaskKind,
  type SubjectDifficulty,
} from '@campusiq/shared';
import { apiRequest } from '../api/client';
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
import './studyPlanner.css';

const STORAGE_KEY = 'campusiq_study_planner_v1';

const DIFFICULTY_BADGE: Record<SubjectDifficulty, BadgeVariant> = {
  Hard: 'danger',
  Medium: 'warning',
  Easy: 'success',
};

const PRIORITY_BADGE: Record<'High' | 'Elevated' | 'Standard', BadgeVariant> = {
  High: 'danger',
  Elevated: 'warning',
  Standard: 'cyan',
};

function loadLocalPlannerState(): StudyPlannerState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudyPlannerState;
      if (Array.isArray(parsed.subjects) && Array.isArray(parsed.tasks) && parsed.settings) {
        return parsed;
      }
    }
  } catch {
    // Ignore invalid local cache and regenerate fresh defaults
  }
  return createDefaultStudyPlannerState();
}

function saveLocalPlannerState(state: StudyPlannerState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function AllocationTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: { name: string; hours: number; pct: number } }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="ciq-chart-tooltip">
      <div className="ciq-chart-tooltip__day">{item.name}</div>
      <div className="ciq-chart-tooltip__row tabular-nums">
        {item.hours} hrs ({item.pct}%)
      </div>
    </div>
  );
}

export function StudyPlannerPage() {
  const { pushToast } = useToast();
  const todayIso = useMemo(() => formatIsoDateLocal(new Date()), []);

  const [planner, setPlanner] = useState<StudyPlannerState>(() => loadLocalPlannerState());
  const [dailyHoursText, setDailyHoursText] = useState(() =>
    String(loadLocalPlannerState().settings.dailyHours)
  );
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [syncLabel, setSyncLabel] = useState<'Local' | 'SQLite Synced'>('Local');

  // Add Subject form state
  const [subjectName, setSubjectName] = useState('');
  const [examDate, setExamDate] = useState(() => addDaysIso(todayIso, 7));
  const [difficulty, setDifficulty] = useState<SubjectDifficulty>('Medium');
  const [topicsRaw, setTopicsRaw] = useState('');
  const [formErrors, setFormErrors] = useState<{
    name?: string;
    examDate?: string;
    topics?: string;
  }>({});

  // Per-subject inline topic draft
  const [topicDrafts, setTopicDrafts] = useState<Record<string, string>>({});

  // Custom daily task draft
  const [customTitle, setCustomTitle] = useState('');
  const [customSubjectId, setCustomSubjectId] = useState('');
  const [customKind, setCustomKind] = useState<StudyTaskKind>('study');

  // Hydrate from backend SQLite if previously saved
  useEffect(() => {
    let active = true;
    apiRequest<{ state: StudyPlannerState | null }>('/api/study-planner')
      .then((res) => {
        if (!active) return;
        if (res.state) {
          setPlanner(res.state);
          setDailyHoursText(String(res.state.settings.dailyHours));
          saveLocalPlannerState(res.state);
        } else {
          // Persist initial default plan to SQLite
          const initial = loadLocalPlannerState();
          void apiRequest('/api/study-planner', {
            method: 'PUT',
            body: JSON.stringify({ state: initial }),
          }).catch(() => {});
        }
        setSyncLabel('SQLite Synced');
      })
      .catch(() => {
        if (active) setSyncLabel('Local');
      });

    return () => {
      active = false;
    };
  }, []);

  const persistState = (next: StudyPlannerState) => {
    setPlanner(next);
    saveLocalPlannerState(next);
    void apiRequest('/api/study-planner', {
      method: 'PUT',
      body: JSON.stringify({ state: next }),
    })
      .then(() => setSyncLabel('SQLite Synced'))
      .catch(() => setSyncLabel('Local'));
  };

  const prioritySummaries = useMemo(
    () => summarizeStudyPlan(planner.subjects, planner.tasks, todayIso),
    [planner.subjects, planner.tasks, todayIso]
  );

  const calendarDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const date = addDaysIso(todayIso, idx);
      return {
        date,
        label: idx === 0 ? `Today · ${formatShortDayLabel(date)}` : formatShortDayLabel(date),
        shortLabel: formatShortDayLabel(date),
        tasks: planner.tasks.filter((t) => t.date === date),
      };
    });
  }, [planner.tasks, todayIso]);

  const selectedDayTasks = useMemo(
    () => planner.tasks.filter((t) => t.date === selectedDate),
    [planner.tasks, selectedDate]
  );

  const totalTasks = planner.tasks.length;
  const completedTasks = planner.tasks.filter((t) => t.completed).length;
  const overallProgressPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const revisionCount = planner.tasks.filter((t) => t.kind === 'revision').length;

  const selectedCompleted = selectedDayTasks.filter((t) => t.completed).length;
  const selectedDayPct =
    selectedDayTasks.length > 0
      ? Math.round((selectedCompleted / selectedDayTasks.length) * 100)
      : 0;

  const upcomingCountdowns = useMemo(
    () => [...prioritySummaries].sort((a, b) => a.daysRemaining - b.daysRemaining),
    [prioritySummaries]
  );

  const nearestExam = upcomingCountdowns[0];

  const allocationChartData = useMemo(
    () =>
      prioritySummaries.map((item) => ({
        name:
          item.subject.name.length > 14
            ? `${item.subject.name.slice(0, 13)}…`
            : item.subject.name,
        hours: item.plannedHours,
        pct: item.allocationPct,
        color: item.subject.color,
      })),
    [prioritySummaries]
  );

  const regenerateSchedule = (
    nextSubjects: StudySubject[] = planner.subjects,
    nextSettings = planner.settings,
    notify = true
  ) => {
    const customTasks = planner.tasks.filter(
      (t) => t.isCustom && nextSubjects.some((s) => s.id === t.subjectId)
    );
    const generated = generateStudySchedule(nextSubjects, nextSettings, todayIso);
    const nextState: StudyPlannerState = {
      subjects: nextSubjects,
      settings: nextSettings,
      tasks: [...generated, ...customTasks],
      lastGeneratedAt: new Date().toISOString(),
    };
    persistState(nextState);
    if (notify) {
      pushToast({
        title: 'Study Plan Generated',
        description: `Scheduled ${generated.length} sessions across 7 days using priority & deadline rules.`,
        variant: 'success',
      });
    }
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTopics = topicsRaw
      .split(/[,\n]/)
      .map((t) => t.trim())
      .filter(Boolean);

    const validation = validateSubjectDraft({
      name: subjectName,
      examDate,
      topics: parsedTopics,
    });

    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }

    const newSubject: StudySubject = {
      id: `subj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: subjectName.trim(),
      examDate,
      difficulty,
      topics: parsedTopics,
      color: pickSubjectColor(planner.subjects.length),
    };

    const nextSubjects = [...planner.subjects, newSubject];
    setSubjectName('');
    setTopicsRaw('');
    setFormErrors({});
    regenerateSchedule(nextSubjects, planner.settings, false);

    pushToast({
      title: 'Subject Added',
      description: `${newSubject.name} added and scheduled by priority.`,
      variant: 'success',
    });
  };

  const handleDeleteSubject = (subjectId: string) => {
    const target = planner.subjects.find((s) => s.id === subjectId);
    const nextSubjects = planner.subjects.filter((s) => s.id !== subjectId);
    const generated = generateStudySchedule(nextSubjects, planner.settings, todayIso);
    const remainingCustom = planner.tasks.filter(
      (t) => t.isCustom && t.subjectId !== subjectId
    );

    persistState({
      ...planner,
      subjects: nextSubjects,
      tasks: [...generated, ...remainingCustom],
      lastGeneratedAt: new Date().toISOString(),
    });

    if (target) {
      pushToast({
        title: 'Subject Removed',
        description: `${target.name} deleted and schedule updated.`,
        variant: 'info',
      });
    }
  };

  const handleUpdateSubject = (
    subjectId: string,
    patch: Partial<Pick<StudySubject, 'difficulty' | 'examDate'>>
  ) => {
    const nextSubjects = planner.subjects.map((s) =>
      s.id === subjectId ? { ...s, ...patch } : s
    );
    regenerateSchedule(nextSubjects, planner.settings, false);
  };

  const handleAddTopic = (subjectId: string) => {
    const raw = (topicDrafts[subjectId] ?? '').trim();
    if (!raw) return;

    const nextSubjects = planner.subjects.map((s) =>
      s.id === subjectId ? { ...s, topics: [...s.topics, raw] } : s
    );
    setTopicDrafts((prev) => ({ ...prev, [subjectId]: '' }));
    regenerateSchedule(nextSubjects, planner.settings, false);
  };

  const handleRemoveTopic = (subjectId: string, topicIndex: number) => {
    const nextSubjects = planner.subjects.map((s) =>
      s.id === subjectId
        ? { ...s, topics: s.topics.filter((_, idx) => idx !== topicIndex) }
        : s
    );
    regenerateSchedule(nextSubjects, planner.settings, false);
  };

  const handleToggleTask = (taskId: string) => {
    const nextTasks = planner.tasks.map((task) =>
      task.id === taskId ? { ...task, completed: !task.completed } : task
    );
    persistState({ ...planner, tasks: nextTasks });
  };

  const handleAddCustomTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = customTitle.trim();
    const subject =
      planner.subjects.find((s) => s.id === customSubjectId) ?? planner.subjects[0];
    if (!title || !subject) return;

    const newTask: StudyTask = {
      id: `custom-${Date.now()}`,
      subjectId: subject.id,
      subjectName: subject.name,
      subjectColor: subject.color,
      title,
      topic: title,
      date: selectedDate,
      dayLabel: formatShortDayLabel(selectedDate),
      timeSlot: 'Flexible',
      durationHours: 1,
      kind: customKind,
      completed: false,
      isCustom: true,
    };

    setCustomTitle('');
    persistState({ ...planner, tasks: [...planner.tasks, newTask] });
    pushToast({
      title: 'Daily Task Created',
      description: `Added "${title}" to ${formatShortDayLabel(selectedDate)}.`,
      variant: 'success',
    });
  };

  const handleResetSample = () => {
    const fresh = createDefaultStudyPlannerState(todayIso);
    persistState(fresh);
    setDailyHoursText(String(fresh.settings.dailyHours));
    setSelectedDate(todayIso);
    pushToast({
      title: 'Sample Plan Restored',
      description: 'Restored default subjects and 7-day study schedule.',
      variant: 'info',
    });
  };

  return (
    <div className="ciq-sp">
      <PageHeader
        eyebrow="Rule-Based Scheduling Engine"
        eyebrowIcon={<CalendarRange size={13} />}
        title="Smart Study Planner"
        subtitle="Prioritizes harder subjects and closer exam dates using deterministic local scheduling rules—automatically balancing topic study and revision sessions."
        actions={
          <>
            <Badge variant={syncLabel === 'SQLite Synced' ? 'success' : 'cyan'}>
              {syncLabel}
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RotateCcw size={14} />}
              onClick={handleResetSample}
            >
              Reset Sample
            </Button>
            <Button
              variant="primary"
              size="md"
              leftIcon={<RefreshCw size={16} />}
              onClick={() => regenerateSchedule()}
              disabled={planner.subjects.length === 0}
            >
              Regenerate Plan
            </Button>
          </>
        }
      />

      {/* Progress & Overview Metrics */}
      <section className="ciq-grid-4" aria-label="Study plan metrics">
        <StatCard
          label="Daily Availability"
          value={`${planner.settings.dailyHours} hrs`}
          icon={<Clock size={18} />}
          badge={<Badge variant="cyan">{planner.settings.preferredTime}</Badge>}
          footerLeft="Weekly capacity"
          footerRight={`${Math.round(planner.settings.dailyHours * 7 * 10) / 10} hrs/wk`}
        />
        <StatCard
          label="Plan Completion"
          value={`${overallProgressPct}%`}
          icon={<CheckCircle2 size={18} />}
          badge={<Badge variant="success">{completedTasks}/{totalTasks} tasks</Badge>}
          footerLeft="7-day progress"
          footerRight={`${totalTasks - completedTasks} remaining`}
        />
        <StatCard
          label="Revision Sessions"
          value={String(revisionCount)}
          icon={<Sparkles size={18} />}
          badge={<Badge variant="accent">Auto-included</Badge>}
          footerLeft="Topic study blocks"
          footerRight={`${totalTasks - revisionCount} blocks`}
        />
        <StatCard
          label="Nearest Exam"
          value={
            nearestExam
              ? nearestExam.daysRemaining <= 0
                ? 'Today'
                : `${nearestExam.daysRemaining} days`
              : '—'
          }
          icon={<Flame size={18} />}
          badge={
            nearestExam ? (
              <Badge variant={nearestExam.daysRemaining <= 5 ? 'danger' : 'warning'}>
                {nearestExam.subject.difficulty}
              </Badge>
            ) : undefined
          }
          footerLeft={nearestExam ? nearestExam.subject.name : 'No subjects'}
          footerRight={nearestExam ? nearestExam.subject.examDate : ''}
        />
      </section>

      {/* Top Row: Study Availability + Add Subject | Time Allocation + Exam Countdown */}
      <section className="ciq-sp-top">
        <Card>
          <CardHeader
            title="Subjects & Study Availability"
            subtitle="Configure daily hours, preferred window, and add subjects to schedule"
          />

          <div className="ciq-sp-availability">
            <div className="ciq-field">
              <label htmlFor="sp-daily-hours" className="ciq-field__label">
                <span>Available study hours / day</span>
                <span className="ciq-field__hint">0.5 – 12 hrs</span>
              </label>
              <input
                id="sp-daily-hours"
                type="number"
                min={0.5}
                max={12}
                step={0.5}
                className="ciq-input"
                value={dailyHoursText}
                onChange={(e) => {
                  const raw = e.target.value;
                  setDailyHoursText(raw);
                  const parsed = Number(raw);
                  if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= 0.5 && parsed <= 12) {
                    const nextSettings = { ...planner.settings, dailyHours: parsed };
                    regenerateSchedule(planner.subjects, nextSettings, false);
                  }
                }}
                onBlur={() => setDailyHoursText(String(planner.settings.dailyHours))}
              />
            </div>

            <div className="ciq-field">
              <label htmlFor="sp-pref-time" className="ciq-field__label">
                <span>Preferred study time</span>
              </label>
              <select
                id="sp-pref-time"
                className="ciq-select"
                value={planner.settings.preferredTime}
                onChange={(e) => {
                  const nextSettings = {
                    ...planner.settings,
                    preferredTime: e.target.value as PreferredStudyTime,
                  };
                  regenerateSchedule(planner.subjects, nextSettings, false);
                }}
              >
                <option value="Morning">Morning (08:00 start)</option>
                <option value="Afternoon">Afternoon (14:00 start)</option>
                <option value="Evening">Evening (18:00 start)</option>
                <option value="Night">Night (20:30 start)</option>
              </select>
            </div>
          </div>

          <form className="ciq-sp-form" onSubmit={handleAddSubject}>
            <div className="ciq-field">
              <label htmlFor="sp-subject-name" className="ciq-field__label">
                <span>Subject name</span>
              </label>
              <input
                id="sp-subject-name"
                type="text"
                className={`ciq-input ${formErrors.name ? 'ciq-input--error' : ''}`}
                placeholder="e.g., Operating Systems"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
              />
              {formErrors.name && <span className="ciq-field__error">{formErrors.name}</span>}
            </div>

            <div className="ciq-field">
              <label htmlFor="sp-exam-date" className="ciq-field__label">
                <span>Exam date</span>
              </label>
              <input
                id="sp-exam-date"
                type="date"
                className={`ciq-input ${formErrors.examDate ? 'ciq-input--error' : ''}`}
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
              />
              {formErrors.examDate && (
                <span className="ciq-field__error">{formErrors.examDate}</span>
              )}
            </div>

            <div className="ciq-field">
              <label htmlFor="sp-difficulty" className="ciq-field__label">
                <span>Difficulty</span>
              </label>
              <select
                id="sp-difficulty"
                className="ciq-select"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as SubjectDifficulty)}
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>

            <div className="ciq-field" style={{ justifyContent: 'flex-end' }}>
              <Button type="submit" variant="primary" size="lg" leftIcon={<Plus size={16} />}>
                Add Subject &amp; Plan
              </Button>
            </div>

            <div className="ciq-field ciq-sp-form__full">
              <label htmlFor="sp-topics" className="ciq-field__label">
                <span>Syllabus topics</span>
                <span className="ciq-field__hint">Comma or newline separated</span>
              </label>
              <textarea
                id="sp-topics"
                className="ciq-textarea"
                placeholder="e.g., Process Scheduling, Deadlocks, Virtual Memory"
                value={topicsRaw}
                onChange={(e) => setTopicsRaw(e.target.value)}
              />
              {formErrors.topics && <span className="ciq-field__error">{formErrors.topics}</span>}
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader
            title="Time Allocation & Exam Countdown"
            subtitle="Hours distributed by difficulty and exam proximity"
            action={<Badge variant="accent">{planner.subjects.length} subjects</Badge>}
          />

          {allocationChartData.length === 0 ? (
            <div
              style={{
                height: 185,
                display: 'grid',
                placeItems: 'center',
                borderRadius: 'var(--radius-md)',
                border: '1px dashed var(--border-default)',
                color: 'var(--text-muted)',
                fontSize: '0.84rem',
                textAlign: 'center',
                padding: '1rem',
              }}
            >
              No subjects yet — add a subject to visualize weekly study allocation.
            </div>
          ) : (
            <div style={{ width: '100%', height: 185, minWidth: 0 }}>
              <ResponsiveContainer width="100%" height={185}>
                <BarChart
                  data={allocationChartData}
                  margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="rgba(148, 163, 184, 0.12)"
                    strokeDasharray="4 4"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    unit="h"
                  />
                  <Tooltip
                    content={<AllocationTooltip />}
                    cursor={{ fill: 'rgba(148, 163, 184, 0.06)' }}
                  />
                  <Bar dataKey="hours" radius={[6, 6, 0, 0]} maxBarSize={44}>
                    {allocationChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div
            style={{
              marginTop: '0.85rem',
              paddingTop: '0.85rem',
              borderTop: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
            }}
          >
            <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Upcoming Exam Countdown
            </div>
            {upcomingCountdowns.length === 0 ? (
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Add a subject to see exam countdowns.
              </div>
            ) : (
              upcomingCountdowns.map((item) => (
                <div key={item.subject.id} className="ciq-countdown-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: item.subject.color,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                      {item.subject.name}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {item.subject.examDate}
                    </span>
                    <Badge variant={item.daysRemaining <= 5 ? 'danger' : 'cyan'}>
                      {item.daysRemaining < 0
                        ? 'Passed'
                        : item.daysRemaining === 0
                          ? 'Today'
                          : `${item.daysRemaining}d left`}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </section>

      {/* Subject Priority Cards */}
      <section aria-label="Subject priority cards">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '0.75rem',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Subject Priority Cards</h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Ranked automatically by difficulty + closer exam date
          </span>
        </div>

        {prioritySummaries.length === 0 ? (
          <Card>
            <div
              style={{
                padding: '1.5rem 1rem',
                textAlign: 'center',
                color: 'var(--text-secondary)',
                fontSize: '0.88rem',
              }}
            >
              No subjects added yet. Use the form above or click <strong>Reset Sample</strong> to populate subjects and generate a 7-day plan.
            </div>
          </Card>
        ) : (
        <div className="ciq-sp-subjects-grid">
          {prioritySummaries.map((item) => {
            const pct =
              item.totalTasks > 0
                ? Math.round((item.completedTasks / item.totalTasks) * 100)
                : 0;

            return (
              <Card key={item.subject.id} className="ciq-subject-card">
                <div className="ciq-subject-card__head">
                  <div style={{ display: 'flex', gap: '0.55rem', minWidth: 0 }}>
                    <span
                      className="ciq-subject-dot"
                      style={{ background: item.subject.color }}
                    />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>
                        #{item.priorityRank} {item.subject.name}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Priority score: {item.priorityScore} · {item.plannedHours}h/wk (
                        {item.allocationPct}%)
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Badge variant={DIFFICULTY_BADGE[item.subject.difficulty]}>
                      {item.subject.difficulty}
                    </Badge>
                    <Badge variant={PRIORITY_BADGE[item.priorityTier]}>{item.priorityTier}</Badge>
                    <button
                      type="button"
                      className="ciq-collapse-btn"
                      aria-label={`Delete ${item.subject.name}`}
                      title={`Delete ${item.subject.name}`}
                      onClick={() => handleDeleteSubject(item.subject.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="ciq-subject-inline-controls">
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Exam Date</span>
                    <input
                      type="date"
                      className="ciq-input-sm"
                      aria-label={`Exam date for ${item.subject.name}`}
                      value={item.subject.examDate}
                      onChange={(e) =>
                        handleUpdateSubject(item.subject.id, { examDate: e.target.value })
                      }
                    />
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      Difficulty
                    </span>
                    <select
                      className="ciq-select-sm"
                      aria-label={`Difficulty for ${item.subject.name}`}
                      value={item.subject.difficulty}
                      onChange={(e) =>
                        handleUpdateSubject(item.subject.id, {
                          difficulty: e.target.value as SubjectDifficulty,
                        })
                      }
                    >
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </select>
                  </label>
                </div>

                <div className="ciq-topics-wrap">
                  {item.subject.topics.map((topic, idx) => (
                    <span key={`${topic}-${idx}`} className="ciq-topic-pill">
                      <span>{topic}</span>
                      <button
                        type="button"
                        className="ciq-topic-pill__remove"
                        aria-label={`Remove topic ${topic}`}
                        onClick={() => handleRemoveTopic(item.subject.id, idx)}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>

                <div className="ciq-inline-add">
                  <input
                    type="text"
                    className="ciq-input-sm"
                    placeholder="Add topic…"
                    aria-label={`New topic for ${item.subject.name}`}
                    value={topicDrafts[item.subject.id] ?? ''}
                    onChange={(e) =>
                      setTopicDrafts((prev) => ({ ...prev, [item.subject.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTopic(item.subject.id);
                      }
                    }}
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleAddTopic(item.subject.id)}
                  >
                    Add
                  </Button>
                </div>

                <ProgressBar
                  value={pct}
                  tone={pct === 100 ? 'success' : 'cyan'}
                  size="sm"
                  label={`${item.studySessions} study · ${item.revisionSessions} revision`}
                  valueLabel={`${item.completedTasks}/${item.totalTasks} done`}
                />
              </Card>
            );
          })}
        </div>
        )}
      </section>

      {/* Weekly Study Calendar + Daily Task List */}
      <section className="ciq-sp-schedule-grid">
        <Card>
          <CardHeader
            title="Weekly Study Calendar"
            subtitle="Click any day to inspect or manage its study tasks"
            action={
              <Badge variant="cyan" icon={<CalendarDays size={12} />}>
                7-Day Schedule
              </Badge>
            }
          />

          <div className="ciq-calendar-days">
            {calendarDays.map((day) => {
              const isSelected = day.date === selectedDate;
              return (
                <div
                  key={day.date}
                  role="button"
                  tabIndex={0}
                  className={`ciq-cal-day ${isSelected ? 'ciq-cal-day--selected' : ''}`}
                  onClick={() => setSelectedDate(day.date)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedDate(day.date);
                    }
                  }}
                >
                  <div className="ciq-cal-day__header">
                    <span>{day.shortLabel}</span>
                    <Badge variant="default">{day.tasks.length}</Badge>
                  </div>

                  {day.tasks.length === 0 ? (
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      No sessions
                    </span>
                  ) : (
                    day.tasks.map((task) => (
                      <div
                        key={task.id}
                        className={`ciq-cal-slot ${task.completed ? 'ciq-cal-slot--done' : ''}`}
                        style={{ borderLeftColor: task.subjectColor }}
                      >
                        <div className="ciq-cal-slot__time">
                          {task.timeSlot} · {task.durationHours}h
                        </div>
                        <div className="ciq-cal-slot__title">{task.title}</div>
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Daily Task List"
            subtitle={`Tasks for ${formatShortDayLabel(selectedDate)}`}
            action={
              <Badge variant={selectedDayPct === 100 && selectedDayTasks.length > 0 ? 'success' : 'accent'}>
                {selectedCompleted}/{selectedDayTasks.length} completed
              </Badge>
            }
          />

          <div style={{ marginBottom: '0.9rem' }}>
            <ProgressBar
              value={selectedDayPct}
              tone={selectedDayPct === 100 ? 'success' : 'brand'}
              size="sm"
              label="Day completion"
              valueLabel={`${selectedDayPct}%`}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {selectedDayTasks.length === 0 ? (
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', padding: '0.6rem 0' }}>
                No tasks scheduled for this day. Add a subject or create a custom task below.
              </div>
            ) : (
              selectedDayTasks.map((task) => (
                <div key={task.id} className="ciq-task-item">
                  <button
                    type="button"
                    className={`ciq-task-check ${task.completed ? 'ciq-task-check--done' : ''}`}
                    aria-label={`Mark "${task.title}" as ${task.completed ? 'incomplete' : 'complete'}`}
                    onClick={() => handleToggleTask(task.id)}
                  >
                    {task.completed ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                  </button>
                  <div className="ciq-task-item__body">
                    <div
                      className={`ciq-task-item__title ${
                        task.completed ? 'ciq-task-item__title--done' : ''
                      }`}
                    >
                      {task.title}
                    </div>
                    <div className="ciq-task-item__meta">
                      <span>{task.timeSlot}</span>
                      <span>•</span>
                      <span>{task.durationHours}h</span>
                      <Badge variant={task.kind === 'revision' ? 'accent' : 'cyan'}>
                        {task.kind === 'revision' ? 'Revision' : 'Study'}
                      </Badge>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {planner.subjects.length > 0 && (
            <form
              onSubmit={handleAddCustomTask}
              style={{
                marginTop: '1rem',
                paddingTop: '0.9rem',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.55rem',
              }}
            >
              <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Create custom daily task
              </div>
              <input
                type="text"
                className="ciq-input-sm"
                placeholder="e.g., Solve 2 past paper questions"
                aria-label="Custom daily task title"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
              />
              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <select
                  className="ciq-select-sm"
                  aria-label="Custom task subject"
                  value={customSubjectId || planner.subjects[0]?.id || ''}
                  onChange={(e) => setCustomSubjectId(e.target.value)}
                >
                  {planner.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  className="ciq-select-sm"
                  aria-label="Custom task type"
                  value={customKind}
                  onChange={(e) => setCustomKind(e.target.value as StudyTaskKind)}
                >
                  <option value="study">Study</option>
                  <option value="revision">Revision</option>
                </select>
                <Button type="submit" variant="secondary" size="sm" leftIcon={<BookMarked size={13} />}>
                  Add Task
                </Button>
              </div>
            </form>
          )}
        </Card>
      </section>
    </div>
  );
}
