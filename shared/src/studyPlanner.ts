export type SubjectDifficulty = 'Easy' | 'Medium' | 'Hard';
export type PreferredStudyTime = 'Morning' | 'Afternoon' | 'Evening' | 'Night';
export type StudyTaskKind = 'study' | 'revision';

export interface StudySubject {
  id: string;
  name: string;
  examDate: string; // YYYY-MM-DD
  difficulty: SubjectDifficulty;
  topics: string[];
  color: string;
}

export interface StudyPlannerSettings {
  dailyHours: number;
  preferredTime: PreferredStudyTime;
}

export interface StudyTask {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectColor: string;
  title: string;
  topic: string;
  date: string; // YYYY-MM-DD
  dayLabel: string; // e.g. Mon, Nov 30
  timeSlot: string; // e.g. 18:00 - 19:00
  durationHours: number;
  kind: StudyTaskKind;
  completed: boolean;
  isCustom?: boolean;
}

export interface SubjectPrioritySummary {
  subject: StudySubject;
  daysRemaining: number;
  priorityScore: number;
  priorityRank: number;
  priorityTier: 'High' | 'Elevated' | 'Standard';
  plannedHours: number;
  allocationPct: number;
  studySessions: number;
  revisionSessions: number;
  completedTasks: number;
  totalTasks: number;
}

export interface StudyPlannerState {
  subjects: StudySubject[];
  settings: StudyPlannerSettings;
  tasks: StudyTask[];
  lastGeneratedAt: string | null;
}

export interface StudySubjectValidation {
  valid: boolean;
  errors: {
    name?: string;
    examDate?: string;
    topics?: string;
  };
}

const SUBJECT_COLORS = ['#22d3ee', '#3b82f6', '#8b5cf6', '#34d399', '#fbbf24', '#f472b6'];

const DIFFICULTY_WEIGHT: Record<SubjectDifficulty, number> = {
  Hard: 3.0,
  Medium: 2.0,
  Easy: 1.0,
};

const PREFERRED_START_MINUTES: Record<PreferredStudyTime, number> = {
  Morning: 8 * 60,
  Afternoon: 14 * 60,
  Evening: 18 * 60,
  Night: 20 * 60 + 30,
};

export function pickSubjectColor(index: number): string {
  return SUBJECT_COLORS[index % SUBJECT_COLORS.length]!;
}

export function formatIsoDateLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y!, (m ?? 1) - 1, d ?? 1);
  dt.setDate(dt.getDate() + days);
  return formatIsoDateLocal(dt);
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const fromUtc = Date.UTC(fy!, (fm ?? 1) - 1, fd ?? 1);
  const toUtc = Date.UTC(ty!, (tm ?? 1) - 1, td ?? 1);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export function formatShortDayLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y!, (m ?? 1) - 1, d ?? 1);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(dt);
}

function formatClock(totalMinutes: number): string {
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const hrs = Math.floor(wrapped / 60);
  const mins = wrapped % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function validateSubjectDraft(draft: {
  name: string;
  examDate: string;
  topics: string[];
}): StudySubjectValidation {
  const errors: StudySubjectValidation['errors'] = {};

  if (!draft.name.trim()) {
    errors.name = 'Subject name is required.';
  } else if (draft.name.trim().length > 80) {
    errors.name = 'Subject name must be 80 characters or fewer.';
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.examDate)) {
    errors.examDate = 'Please select a valid exam date.';
  }

  if (draft.topics.length === 0) {
    errors.topics = 'Add at least one syllabus topic.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function computeSubjectPriorityScore(
  subject: StudySubject,
  referenceDate: string
): { daysRemaining: number; priorityScore: number } {
  const daysRemaining = diffDaysIso(referenceDate, subject.examDate);
  const effectiveDays = Math.max(1, daysRemaining);
  const difficultyWeight = DIFFICULTY_WEIGHT[subject.difficulty];
  const urgencyWeight = 20 / effectiveDays;
  const topicFactor = 1 + Math.min(subject.topics.length, 12) * 0.06;
  const priorityScore = Math.round(difficultyWeight * urgencyWeight * topicFactor * 10) / 10;

  return { daysRemaining, priorityScore };
}

/**
 * Generates a deterministic 7-day rule-based study & revision schedule prioritizing
 * harder subjects and closer exam dates within the student's daily hour budget.
 */
export function generateStudySchedule(
  subjects: StudySubject[],
  settings: StudyPlannerSettings,
  referenceDate: string = formatIsoDateLocal(new Date())
): StudyTask[] {
  if (subjects.length === 0) return [];

  const safeDailyHours = Math.min(12, Math.max(0.5, Number(settings.dailyHours) || 3));
  const ranked = subjects
    .map((subject) => ({
      subject,
      ...computeSubjectPriorityScore(subject, referenceDate),
    }))
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const totalScore = ranked.reduce((sum, item) => sum + item.priorityScore, 0) || 1;
  const totalWeeklyHours = safeDailyHours * 7;

  // Target weekly hours per subject proportional to priority score
  const targetHoursBySubject = new Map<string, number>();
  const scheduledHoursBySubject = new Map<string, number>();
  const topicCursorBySubject = new Map<string, number>();
  const sessionCountBySubject = new Map<string, number>();

  for (const item of ranked) {
    targetHoursBySubject.set(
      item.subject.id,
      Math.max(1, (item.priorityScore / totalScore) * totalWeeklyHours)
    );
    scheduledHoursBySubject.set(item.subject.id, 0);
    topicCursorBySubject.set(item.subject.id, 0);
    sessionCountBySubject.set(item.subject.id, 0);
  }

  const tasks: StudyTask[] = [];
  const baseStartMinutes = PREFERRED_START_MINUTES[settings.preferredTime] ?? 18 * 60;

  for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
    const date = addDaysIso(referenceDate, dayOffset);
    const dayLabel = formatShortDayLabel(date);

    // Split daily hours into 1.0h blocks (plus a 0.5h block if fractional)
    const blockDurations: number[] = [];
    let remainingDay = Math.round(safeDailyHours * 2) / 2;
    while (remainingDay >= 1) {
      blockDurations.push(1);
      remainingDay -= 1;
    }
    if (remainingDay >= 0.5) {
      blockDurations.push(0.5);
    }

    let cursorMinutes = baseStartMinutes;

    for (let blockIdx = 0; blockIdx < blockDurations.length; blockIdx++) {
      const duration = blockDurations[blockIdx]!;

      // Pick subject with highest deficit relative to priority target, skipping exams already passed if others remain
      const eligible = ranked.filter((item) => diffDaysIso(date, item.subject.examDate) >= 0);
      const pool = eligible.length > 0 ? eligible : ranked;

      let chosen = pool[0]!;
      let bestNeed = -Infinity;

      for (const candidate of pool) {
        const target = targetHoursBySubject.get(candidate.subject.id) ?? 1;
        const used = scheduledHoursBySubject.get(candidate.subject.id) ?? 0;
        const relativeRemaining = (target - used) / target;
        // Weight slightly by priority score so ties go to harder / closer exams
        const needScore = relativeRemaining * 10 + candidate.priorityScore * 0.05;
        if (needScore > bestNeed) {
          bestNeed = needScore;
          chosen = candidate;
        }
      }

      const subject = chosen.subject;
      const usedBefore = scheduledHoursBySubject.get(subject.id) ?? 0;
      scheduledHoursBySubject.set(subject.id, usedBefore + duration);

      const sessionNum = (sessionCountBySubject.get(subject.id) ?? 0) + 1;
      sessionCountBySubject.set(subject.id, sessionNum);

      const topics = subject.topics.length > 0 ? subject.topics : ['Core Syllabus'];
      const topicIdx = topicCursorBySubject.get(subject.id) ?? 0;
      const daysUntilExamOnSlot = diffDaysIso(date, subject.examDate);

      // Schedule a Revision session when exam is <= 2 days away, on every 3rd session, or once all topics are covered
      const shouldRevise =
        daysUntilExamOnSlot <= 2 ||
        sessionNum % 3 === 0 ||
        topicIdx >= topics.length;

      const currentTopic = topics[topicIdx % topics.length]!;
      const kind: StudyTaskKind = shouldRevise ? 'revision' : 'study';

      if (!shouldRevise) {
        topicCursorBySubject.set(subject.id, topicIdx + 1);
      }

      const startStr = formatClock(cursorMinutes);
      const endStr = formatClock(cursorMinutes + Math.round(duration * 60));
      cursorMinutes += Math.round(duration * 60) + 15; // 15m recovery break

      tasks.push({
        id: `task-${date}-${blockIdx}-${subject.id.slice(0, 6)}`,
        subjectId: subject.id,
        subjectName: subject.name,
        subjectColor: subject.color,
        title:
          kind === 'revision'
            ? `Revision: ${subject.name} (${currentTopic})`
            : `Study: ${currentTopic}`,
        topic: currentTopic,
        date,
        dayLabel,
        timeSlot: `${startStr} – ${endStr}`,
        durationHours: duration,
        kind,
        completed: false,
      });
    }
  }

  return tasks;
}

export function summarizeStudyPlan(
  subjects: StudySubject[],
  tasks: StudyTask[],
  referenceDate: string = formatIsoDateLocal(new Date())
): SubjectPrioritySummary[] {
  const ranked = subjects
    .map((subject) => ({
      subject,
      ...computeSubjectPriorityScore(subject, referenceDate),
    }))
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const totalPlannedHours = tasks.reduce((sum, t) => sum + t.durationHours, 0);

  return ranked.map((item, idx) => {
    const subjectTasks = tasks.filter((t) => t.subjectId === item.subject.id);
    const plannedHours = Math.round(
      subjectTasks.reduce((sum, t) => sum + t.durationHours, 0) * 10
    ) / 10;
    const allocationPct =
      totalPlannedHours > 0 ? Math.round((plannedHours / totalPlannedHours) * 100) : 0;

    const priorityTier: SubjectPrioritySummary['priorityTier'] =
      item.subject.difficulty === 'Hard' || item.daysRemaining <= 5 || idx === 0
        ? 'High'
        : item.subject.difficulty === 'Medium' || item.daysRemaining <= 12
          ? 'Elevated'
          : 'Standard';

    return {
      subject: item.subject,
      daysRemaining: item.daysRemaining,
      priorityScore: item.priorityScore,
      priorityRank: idx + 1,
      priorityTier,
      plannedHours,
      allocationPct,
      studySessions: subjectTasks.filter((t) => t.kind === 'study').length,
      revisionSessions: subjectTasks.filter((t) => t.kind === 'revision').length,
      completedTasks: subjectTasks.filter((t) => t.completed).length,
      totalTasks: subjectTasks.length,
    };
  });
}

export function createDefaultStudyPlannerState(
  referenceDate: string = formatIsoDateLocal(new Date())
): StudyPlannerState {
  const subjects: StudySubject[] = [
    {
      id: 'subj-algo',
      name: 'Algorithms & Complexity',
      examDate: addDaysIso(referenceDate, 4),
      difficulty: 'Hard',
      topics: ['Dynamic Programming', 'Graph Shortest Paths', 'NP-Completeness'],
      color: SUBJECT_COLORS[0]!,
    },
    {
      id: 'subj-dbms',
      name: 'Database Systems',
      examDate: addDaysIso(referenceDate, 9),
      difficulty: 'Medium',
      topics: ['B+ Trees & Indexing', 'ACID Transactions', 'Query Optimization'],
      color: SUBJECT_COLORS[1]!,
    },
    {
      id: 'subj-stat',
      name: 'Probability & Statistics',
      examDate: addDaysIso(referenceDate, 15),
      difficulty: 'Easy',
      topics: ['Random Variables', 'Hypothesis Testing', 'Confidence Intervals'],
      color: SUBJECT_COLORS[2]!,
    },
  ];

  const settings: StudyPlannerSettings = {
    dailyHours: 3.5,
    preferredTime: 'Evening',
  };

  return {
    subjects,
    settings,
    tasks: generateStudySchedule(subjects, settings, referenceDate),
    lastGeneratedAt: new Date().toISOString(),
  };
}
