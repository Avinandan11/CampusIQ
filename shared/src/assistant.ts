import {
  computeAssignmentStats,
  formatDueDateLabel,
  getUpcomingPendingAssignments,
  type AssignmentItem,
} from './assignments.js';
import {
  analyzeAttendance,
  type AttendanceInput,
} from './attendance.js';
import type { DailyFocusSummary } from './focusTimer.js';
import {
  formatIsoDateLocal,
  summarizeStudyPlan,
  type StudyPlannerState,
} from './studyPlanner.js';

export type AssistantRole = 'user' | 'assistant';

export interface AssistantMessage {
  id: string;
  role: AssistantRole;
  content: string;
  timestamp: string;
  contextTags?: string[];
}

export interface CampusContextSnapshot {
  attendance: AttendanceInput;
  assignments: AssignmentItem[];
  studyPlanner: StudyPlannerState;
  focusDaily: DailyFocusSummary;
}

export const SUGGESTED_ASSISTANT_PROMPTS: string[] = [
  'Create my exam preparation plan',
  'Help me improve my attendance',
  'Plan my day productively',
  "How should I prepare for tomorrow's exam?",
  'Help me manage my assignments',
];

export function createInitialAssistantMessages(
  now: Date = new Date()
): AssistantMessage[] {
  return [
    {
      id: 'asst-welcome',
      role: 'assistant',
      content:
        "Hi Alex! I'm **CampusIQ Demo AI** — a local, rule-based study assistant connected directly to your live CampusIQ workspace data (no external AI API is used).\n\n" +
        'Ask me about your **attendance buffer**, **upcoming exams**, **study schedule**, **pending assignments**, or **daily focus plan**, or pick one of the suggested prompts below.',
      timestamp: now.toISOString(),
      contextTags: ['CampusIQ Demo AI', 'Local Context'],
    },
  ];
}

function includesAny(text: string, keywords: string[]): boolean {
  return keywords.some((kw) => text.includes(kw));
}

export function generateDemoAssistantReply(
  rawQuery: string,
  context: CampusContextSnapshot,
  now: Date = new Date()
): { content: string; contextTags: string[] } {
  const query = rawQuery.trim().toLowerCase();
  const todayIso = formatIsoDateLocal(now);

  const attendanceResult = analyzeAttendance(context.attendance);
  const assignmentStats = computeAssignmentStats(context.assignments, todayIso);
  const upcomingAssignments = getUpcomingPendingAssignments(context.assignments, todayIso, 3);
  const subjectSummaries = summarizeStudyPlan(
    context.studyPlanner.subjects,
    context.studyPlanner.tasks,
    todayIso
  );
  const nearestExams = [...subjectSummaries].sort((a, b) => a.daysRemaining - b.daysRemaining);
  const todayTasks = context.studyPlanner.tasks.filter((t) => t.date === todayIso);

  // 1. Tomorrow's exam / specific exam preparation
  if (
    includesAny(query, ["tomorrow's exam", 'tomorrow exam', 'exam tomorrow']) ||
    (includesAny(query, ['exam', 'midterm', 'test']) &&
      !includesAny(query, ['plan my day', 'preparation plan', 'study plan']))
  ) {
    const topExam = nearestExams[0];
    if (!topExam) {
      return {
        content:
          'You currently have no subjects with exam dates in your **Smart Study Planner**.\n\n' +
          '• Add your upcoming exam subjects in **Study Planner** with their difficulty and syllabus topics.\n' +
          '• Then ask me again and I will build a targeted countdown checklist.',
        contextTags: ['Study Planner'],
      };
    }

    const topicsList =
      topExam.subject.topics.length > 0
        ? topExam.subject.topics.map((t) => `• **${t}** — do 20 min active recall + 2 practice problems`).join('\n')
        : '• Review core lecture notes and past questions.';

    return {
      content:
        `Based on your CampusIQ Study Planner, your closest exam is **${topExam.subject.name}** (${topExam.subject.difficulty} difficulty, **${
          topExam.daysRemaining <= 0 ? 'today' : `${topExam.daysRemaining} day(s) away`
        }** on ${topExam.subject.examDate}).\n\n` +
        `**High-Impact Exam Prep Checklist:**\n` +
        `${topicsList}\n\n` +
        `**Execution Strategy:**\n` +
        `1. Run **2 × 25-minute Focus Timer blocks** on your weakest topic first.\n` +
        `2. Spend the final 25-minute block on timed past-paper questions without notes.\n` +
        `3. Stop heavy cramming 1 hour before sleep so memory consolidation stays sharp.`,
      contextTags: ['Exams', 'Study Planner', 'Focus Timer'],
    };
  }

  // 2. Attendance
  if (includesAny(query, ['attendance', 'bunk', 'skip', 'miss', 'class', '75%'])) {
    const pctStr =
      attendanceResult.currentPercentage === null
        ? 'No classes logged yet'
        : `${attendanceResult.currentPercentage.toFixed(1)}%`;

    let actionLine: string;
    if (!attendanceResult.hasConductedClasses) {
      actionLine = '• Enter your conducted and attended classes in **Attendance** to unlock skip-buffer calculations.';
    } else if (attendanceResult.status === 'critical') {
      actionLine = attendanceResult.targetImpossible
        ? '• A 100% target cannot be reached once a class is missed. Adjust your target below 100% to calculate recovery.'
        : `• **Recovery Required:** Attend your next **${attendanceResult.classesRequired} consecutive classes** to reach ${attendanceResult.targetPercentage}%.`;
    } else if (attendanceResult.status === 'warning') {
      actionLine =
        `• **Tight Margin:** You can only miss **${attendanceResult.maxMissable ?? 0}** ${
          attendanceResult.maxMissable === 1 ? 'class' : 'classes'
        } before dropping under ${attendanceResult.targetPercentage}%. Attend your upcoming sessions to build safety.`;
    } else {
      actionLine = `• **Healthy Buffer:** You can safely miss up to **${attendanceResult.maxMissable ?? 0} classes** and stay at or above ${attendanceResult.targetPercentage}%.`;
    }

    const attendProj =
      attendanceResult.projectedIfAttendAll !== null
        ? `${attendanceResult.projectedIfAttendAll.toFixed(1)}%`
        : '—';
    const missProj =
      attendanceResult.projectedIfMissAll !== null
        ? `${attendanceResult.projectedIfMissAll.toFixed(1)}%`
        : '—';

    return {
      content:
        `Here is your live **CampusIQ Attendance Analysis**:\n\n` +
        `• **Current Attendance:** ${pctStr} (${context.attendance.attendedClasses}/${context.attendance.totalClasses} classes)\n` +
        `• **Target Threshold:** ${attendanceResult.targetPercentage}% · Status: **${attendanceResult.statusLabel}**\n` +
        `${actionLine}\n` +
        `• **Upcoming Window (${context.attendance.upcomingClasses} classes):** Attending all lifts you to **${attendProj}**; missing all drops you to **${missProj}**.\n\n` +
        `Tip: Open **Attendance → Tomorrow Simulator** before skipping any session to preview the exact impact.`,
      contextTags: ['Attendance', 'Live Metrics'],
    };
  }

  // 3. Exam preparation plan / Study plan
  if (includesAny(query, ['study plan', 'preparation plan', 'exam preparation', 'syllabus', 'revision', 'planner'])) {
    if (subjectSummaries.length === 0) {
      return {
        content:
          'Your **Smart Study Planner** currently has no subjects configured.\n\n' +
          '• Go to **Study Planner**, add your subjects, exam dates, and topics, then click **Regenerate Plan**.',
        contextTags: ['Study Planner'],
      };
    }

    const priorityLines = subjectSummaries
      .slice(0, 3)
      .map(
        (s) =>
          `• **#${s.priorityRank} ${s.subject.name}** (${s.subject.difficulty}, exam in ${s.daysRemaining}d) — **${s.plannedHours}h/wk** (${s.studySessions} study, ${s.revisionSessions} revision)`
      )
      .join('\n');

    return {
      content:
        `Here is your **Exam Preparation Plan** built from your Study Planner (${context.studyPlanner.settings.dailyHours} hrs/day · ${context.studyPlanner.settings.preferredTime} window):\n\n` +
        `${priorityLines}\n\n` +
        `**Recommended Cadence:**\n` +
        `• Lead with **#${subjectSummaries[0]!.subject.name}** while energy is highest.\n` +
        `• Complete the auto-scheduled **Revision** blocks in your Weekly Calendar to lock in recall before exam day.`,
      contextTags: ['Study Planner', 'Exams'],
    };
  }

  // 4. Assignments
  if (includesAny(query, ['assignment', 'homework', 'deadline', 'due', 'overdue', 'submission'])) {
    if (assignmentStats.total === 0) {
      return {
        content:
          'You have **0 assignments** in your Assignment Manager right now.\n\n' +
          '• Head to **Assignments → New Assignment** to log upcoming deadlines and priorities.',
        contextTags: ['Assignments'],
      };
    }

    const topLines =
      upcomingAssignments.length > 0
        ? upcomingAssignments
            .map(
              (a) =>
                `• **${a.title}** (${a.subject}) — ${formatDueDateLabel(a.dueDate, todayIso)} · **${a.priority} Priority**`
            )
            .join('\n')
        : '• All tracked assignments are currently completed!';

    return {
      content:
        `Here is your live **CampusIQ Assignment Queue**:\n\n` +
        `• **Pending:** ${assignmentStats.pending} · **Completed:** ${assignmentStats.completed}/${assignmentStats.total} (${assignmentStats.completionPct}%)\n` +
        `• **Overdue:** ${assignmentStats.overdue}\n\n` +
        `**Top Deadlines to Tackle Next:**\n` +
        `${topLines}\n\n` +
        `Tip: Tackle ${
          assignmentStats.overdue > 0 ? 'overdue tasks first' : 'High-priority items before medium ones'
        } using 25-minute Focus Timer blocks.`,
      contextTags: ['Assignments', 'Deadlines'],
    };
  }

  // 5. Plan my day / Productivity / Focus / Time management
  if (
    includesAny(query, [
      'plan my day',
      'productive',
      'productivity',
      'focus',
      'pomodoro',
      'timer',
      'time management',
      'schedule',
      'day',
    ])
  ) {
    const topTask = upcomingAssignments[0];
    const remainingTodayTasks = todayTasks.filter((t) => !t.completed);
    const firstStudyBlock = remainingTodayTasks[0];

    return {
      content:
        `Here is a realistic **Today Action Plan** built from your live CampusIQ schedule:\n\n` +
        `• **Focus Progress Today:** ${context.focusDaily.completedFocusSessions} completed sessions (${context.focusDaily.totalFocusMinutes} min logged)\n` +
        `• **Priority Study Block (${context.studyPlanner.settings.preferredTime}):** ${
          firstStudyBlock
            ? `**${firstStudyBlock.title}** (${firstStudyBlock.timeSlot})`
            : `Review top subject in Study Planner (${context.studyPlanner.settings.dailyHours}h daily goal)`
        }\n` +
        `• **Top Assignment Deadline:** ${
          topTask
            ? `**${topTask.title}** (${topTask.subject}) — ${formatDueDateLabel(topTask.dueDate, todayIso)}`
            : 'No pending assignments!'
        }\n` +
        `• **Attendance Check:** Currently **${
          attendanceResult.currentPercentage !== null
            ? `${attendanceResult.currentPercentage.toFixed(1)}%`
            : 'not logged'
        }** (${attendanceResult.statusLabel})\n\n` +
        `**Time-Blocked Blueprint:**\n` +
        `1. **Block 1 (25m Focus + 5m Break):** Make measurable progress on ${topTask ? topTask.title : 'your highest-priority subject'}.\n` +
        `2. **Block 2 (25m Focus + 5m Break):** Complete ${firstStudyBlock ? firstStudyBlock.topic : 'one syllabus topic'} and summarize key takeaways.\n` +
        `3. **Block 3 (25m Focus):** Quick active-recall quiz before wrapping up.`,
      contextTags: ['Productivity', 'Focus Timer', 'Study Planner', 'Assignments'],
    };
  }

  // Fallback helpful contextual summary
  return {
    content:
      `I'm **CampusIQ Demo AI** (running locally with your workspace state). Right now I can see:\n\n` +
      `• **Attendance:** ${
        attendanceResult.currentPercentage !== null
          ? `${attendanceResult.currentPercentage.toFixed(1)}% (${attendanceResult.statusLabel})`
          : 'No classes entered'
      }\n` +
      `• **Assignments:** ${assignmentStats.pending} pending (${assignmentStats.overdue} overdue)\n` +
      `• **Study Planner:** ${subjectSummaries.length} subjects (${context.studyPlanner.settings.dailyHours} hrs/day)\n` +
      `• **Focus Timer:** ${context.focusDaily.completedFocusSessions} focus sessions completed today\n\n` +
      `Try asking specifically about **attendance**, **upcoming exams**, **study plan**, **assignments**, or **planning your day productively**!`,
    contextTags: ['CampusIQ Demo AI', 'Overview'],
  };
}
