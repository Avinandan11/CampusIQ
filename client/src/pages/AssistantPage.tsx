import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  CalendarCheck2,
  CalendarRange,
  ClipboardList,
  Info,
  SendHorizonal,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import {
  analyzeAttendance,
  computeAssignmentStats,
  createDefaultStudyPlannerState,
  createInitialAssistantMessages,
  formatIsoDateLocal,
  generateDemoAssistantReply,
  SUGGESTED_ASSISTANT_PROMPTS,
  type AssignmentItem,
  type AssistantMessage,
  type StudyPlannerState,
} from '@campusiq/shared';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  PageHeader,
  useToast,
} from '../components/ui';
import { useFocusTimer } from '../context/FocusTimerContext';
import { loadAttendanceFromStorage } from '../utils/attendanceStorage';
import './assistant.css';

const CHAT_STORAGE_KEY = 'campusiq_assistant_history_v1';
const STUDY_PLANNER_STORAGE_KEY = 'campusiq_study_planner_v1';

export interface AssistantPageProps {
  assignments: AssignmentItem[];
}

function loadChatHistory(): AssistantMessage[] {
  try {
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AssistantMessage[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fall back to welcome greeting
  }
  return createInitialAssistantMessages();
}

function loadStudyPlannerSnapshot(): StudyPlannerState {
  try {
    const raw = window.localStorage.getItem(STUDY_PLANNER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudyPlannerState;
      if (Array.isArray(parsed.subjects) && Array.isArray(parsed.tasks) && parsed.settings) {
        return parsed;
      }
    }
  } catch {
    // Fall back to default state
  }
  return createDefaultStudyPlannerState();
}

function formatMessageTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

/**
 * Renders inline **bold** segments safely without dangerouslySetInnerHTML.
 */
function renderFormattedText(content: string) {
  return content.split('\n').map((line, lineIdx) => {
    const segments = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={lineIdx} className="ciq-msg-line">
        {segments.map((part, segIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return <strong key={segIdx}>{part.slice(2, -2)}</strong>;
          }
          return <span key={segIdx}>{part}</span>;
        })}
      </p>
    );
  });
}

export function AssistantPage({ assignments }: AssistantPageProps) {
  const { pushToast } = useToast();
  const { daily: focusDaily } = useFocusTimer();

  const [messages, setMessages] = useState<AssistantMessage[]>(loadChatHistory);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimerRef = useRef<number | null>(null);

  const todayIso = useMemo(() => formatIsoDateLocal(new Date()), []);
  const attendanceSnapshot = useMemo(() => loadAttendanceFromStorage(), []);
  const studyPlannerSnapshot = useMemo(() => loadStudyPlannerSnapshot(), []);

  const attendanceAnalysis = useMemo(
    () => analyzeAttendance(attendanceSnapshot),
    [attendanceSnapshot]
  );
  const assignmentStats = useMemo(
    () => computeAssignmentStats(assignments, todayIso),
    [assignments, todayIso]
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages, isTyping]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
      }
    };
  }, []);

  const sendMessage = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isTyping) return;

    const userMsg: AssistantMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setIsTyping(true);

    // Refresh snapshots at send time so responses always reflect latest local changes
    const liveAttendance = loadAttendanceFromStorage();
    const livePlanner = loadStudyPlannerSnapshot();

    typingTimerRef.current = window.setTimeout(() => {
      const { content, contextTags } = generateDemoAssistantReply(trimmed, {
        attendance: liveAttendance,
        assignments,
        studyPlanner: livePlanner,
        focusDaily,
      });

      const assistantMsg: AssistantMessage = {
        id: `asst-${Date.now()}`,
        role: 'assistant',
        content,
        timestamp: new Date().toISOString(),
        contextTags,
      };

      setMessages((prev) => [...prev, assistantMsg]);
      setIsTyping(false);
    }, 360);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(inputValue);
  };

  const handleClearChat = () => {
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    setIsTyping(false);
    const fresh = createInitialAssistantMessages();
    setMessages(fresh);
    pushToast({
      title: 'Chat Cleared',
      description: 'Started a fresh CampusIQ Demo AI conversation.',
      variant: 'info',
      durationMs: 2200,
    });
  };

  return (
    <div className="ciq-ai">
      <PageHeader
        eyebrow="CampusIQ Demo AI · Local Context Engine"
        eyebrowIcon={<Sparkles size={13} />}
        title="AI Student Assistant"
        subtitle="Local rule-based assistant using your real CampusIQ attendance, study schedule, assignments, and focus timer data."
        actions={
          <>
            <Badge variant="accent" icon={<Bot size={12} />}>
              CampusIQ Demo AI
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Trash2 size={14} />}
              onClick={handleClearChat}
            >
              Clear Chat
            </Button>
          </>
        }
      />

      <section className="ciq-ai-layout">
        {/* Main Chat Interface */}
        <Card className="ciq-chat-card">
          <div className="ciq-chat-topbar">
            <div className="ciq-chat-identity">
              <div className="ciq-ai-avatar" aria-hidden="true">
                <Sparkles size={17} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>CampusIQ Demo AI</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                  Local workspace intelligence · No external AI API connected
                </div>
              </div>
            </div>
            <Badge variant="cyan">Context Active</Badge>
          </div>

          <div
            className="ciq-chat-messages"
            role="log"
            aria-label="Chat history"
            aria-live="polite"
          >
            {messages.map((msg) => (
              <div key={msg.id} className={`ciq-msg-row ciq-msg-row--${msg.role}`}>
                {msg.role === 'assistant' ? (
                  <div className="ciq-ai-avatar" aria-hidden="true">
                    <Bot size={17} />
                  </div>
                ) : (
                  <div className="ciq-user-avatar" aria-hidden="true">
                    AM
                  </div>
                )}

                <div className={`ciq-msg-bubble ciq-msg-bubble--${msg.role}`}>
                  <div className="ciq-msg-meta">
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      {msg.role === 'assistant' ? 'CampusIQ Demo AI' : 'Alex Morgan'}
                    </span>
                    <span>•</span>
                    <span>{formatMessageTime(msg.timestamp)}</span>
                    {msg.contextTags?.map((tag) => (
                      <Badge key={tag} variant="default">
                        {tag}
                      </Badge>
                    ))}
                  </div>

                  <div className="ciq-msg-lines">{renderFormattedText(msg.content)}</div>
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="ciq-msg-row ciq-msg-row--assistant" role="status" aria-label="CampusIQ Demo AI is typing">
                <div className="ciq-ai-avatar" aria-hidden="true">
                  <Bot size={17} />
                </div>
                <div className="ciq-msg-bubble ciq-msg-bubble--assistant">
                  <div className="ciq-typing-dots">
                    <span className="ciq-typing-dot" />
                    <span className="ciq-typing-dot" />
                    <span className="ciq-typing-dot" />
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Suggested Prompts */}
          <div className="ciq-prompts-bar" aria-label="Suggested prompts">
            {SUGGESTED_ASSISTANT_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="ciq-prompt-chip"
                disabled={isTyping}
                onClick={() => sendMessage(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form className="ciq-chat-input-bar" onSubmit={handleSubmit}>
            <input
              type="text"
              className="ciq-chat-input"
              placeholder="Ask CampusIQ Demo AI about attendance, exams, study plan, or assignments…"
              aria-label="Message CampusIQ Demo AI"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              rightIcon={<SendHorizonal size={16} />}
              disabled={isTyping || !inputValue.trim()}
            >
              Send
            </Button>
          </form>
        </Card>

        {/* Live Context Panel */}
        <Card>
          <CardHeader
            title="Live CampusIQ Context"
            subtitle="Workspace data powering Demo AI replies"
            action={<Badge variant="cyan">Local Sync</Badge>}
          />

          <div className="ciq-context-list">
            <div className="ciq-context-item">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <CalendarCheck2 size={16} style={{ color: 'var(--accent-cyan)' }} />
                <div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Attendance</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {attendanceSnapshot.attendedClasses}/{attendanceSnapshot.totalClasses} classes
                  </div>
                </div>
              </div>
              <Badge
                variant={
                  attendanceAnalysis.status === 'safe'
                    ? 'success'
                    : attendanceAnalysis.status === 'warning'
                      ? 'warning'
                      : 'danger'
                }
              >
                {attendanceAnalysis.currentPercentage === null
                  ? '—'
                  : `${attendanceAnalysis.currentPercentage.toFixed(1)}%`}
              </Badge>
            </div>

            <div className="ciq-context-item">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <ClipboardList size={16} style={{ color: 'var(--accent-cyan)' }} />
                <div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Assignments</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {assignmentStats.overdue} overdue · {assignmentStats.completed} done
                  </div>
                </div>
              </div>
              <Badge variant="warning">{assignmentStats.pending} pending</Badge>
            </div>

            <div className="ciq-context-item">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <CalendarRange size={16} style={{ color: 'var(--accent-cyan)' }} />
                <div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Study Planner</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {studyPlannerSnapshot.settings.dailyHours}h/day ·{' '}
                    {studyPlannerSnapshot.settings.preferredTime}
                  </div>
                </div>
              </div>
              <Badge variant="accent">{studyPlannerSnapshot.subjects.length} subjects</Badge>
            </div>

            <div className="ciq-context-item">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <Timer size={16} style={{ color: 'var(--accent-cyan)' }} />
                <div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Focus Timer</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {focusDaily.totalFocusMinutes} min logged today
                  </div>
                </div>
              </div>
              <Badge variant="success">{focusDaily.completedFocusSessions} done</Badge>
            </div>
          </div>

          <div className="ciq-demo-notice">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>
              <Info size={14} style={{ color: 'var(--accent-cyan)' }} />
              <span>CampusIQ Demo AI Disclosure</span>
            </div>
            Responses are generated locally in JavaScript using keyword matching and your live CampusIQ metrics. No external LLM or AI API is called.
          </div>
        </Card>
      </section>
    </div>
  );
}
