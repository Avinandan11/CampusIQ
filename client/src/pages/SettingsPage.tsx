import { useState } from 'react';
import {
  CheckCircle2,
  Monitor,
  RotateCcw,
  Save,
  Settings as SettingsIcon,
  Shield,
  User,
  X,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  PageHeader,
  useToast,
} from '../components/ui';
import type { StudentSettings } from '../utils/settingsStorage';

export interface SettingsPageProps {
  settings: StudentSettings;
  onUpdateSettings: (next: StudentSettings) => void;
  onResetAllDemoData: () => void;
}

export function SettingsPage({
  settings,
  onUpdateSettings,
  onResetAllDemoData,
}: SettingsPageProps) {
  const { pushToast } = useToast();

  const [name, setName] = useState(settings.studentName);
  const [program, setProgram] = useState(settings.program);
  const [semester, setSemester] = useState(settings.semester);
  const [email, setEmail] = useState(settings.email);
  const [errors, setErrors] = useState<{ studentName?: string; program?: string; email?: string }>(
    {}
  );
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { studentName?: string; program?: string; email?: string } = {};

    if (!name.trim()) {
      nextErrors.studentName = 'Student name is required.';
    }
    if (!program.trim()) {
      nextErrors.program = 'Academic program is required.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    onUpdateSettings({
      ...settings,
      studentName: name.trim(),
      program: program.trim(),
      semester: semester.trim() || 'Semester 5 · Fall 2026',
      email: email.trim(),
    });

    pushToast({
      title: 'Settings Saved',
      description: 'Updated student profile across Dashboard and topbar.',
      variant: 'success',
    });
  };

  const handleTogglePresentation = () => {
    const nextMode = !settings.presentationMode;
    onUpdateSettings({
      ...settings,
      presentationMode: nextMode,
    });
    pushToast({
      title: nextMode ? 'Presentation Mode Enabled' : 'Presentation Mode Exited',
      description: nextMode
        ? 'Sidebar and secondary chrome hidden for classroom demonstration.'
        : 'Restored full navigation sidebar and utility header.',
      variant: 'info',
      durationMs: 2600,
    });
  };

  const handleConfirmReset = () => {
    setConfirmResetOpen(false);
    onResetAllDemoData();
    setName('Alex Morgan');
    setProgram('B.S. Computer Science');
    setSemester('Semester 5 · Fall 2026');
    setEmail('alex.morgan@campusiq.edu');
    setErrors({});
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <PageHeader
        eyebrow="Workspace Preferences"
        eyebrowIcon={<SettingsIcon size={13} />}
        title="Settings & Demo Controls"
        subtitle="Configure student identity, toggle classroom presentation mode, or reset all CampusIQ local and SQLite demo data."
        actions={
          <Badge variant={settings.presentationMode ? 'cyan' : 'accent'}>
            {settings.presentationMode ? 'Presentation Mode ON' : 'Standard Workspace'}
          </Badge>
        }
      />

      <section className="ciq-grid-2">
        {/* Student Profile Settings */}
        <Card>
          <CardHeader
            title="Student Profile"
            subtitle="Synced with Dashboard welcome banner and header menu"
            action={<Badge variant="cyan" icon={<User size={12} />}>Local Profile</Badge>}
          />

          <form
            onSubmit={handleSaveProfile}
            style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}
          >
            <div className="ciq-field">
              <label htmlFor="set-name" className="ciq-field__label">
                <span>Student name</span>
              </label>
              <input
                id="set-name"
                type="text"
                className={`ciq-input ${errors.studentName ? 'ciq-input--error' : ''}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              {errors.studentName && (
                <span className="ciq-field__error" role="alert">
                  {errors.studentName}
                </span>
              )}
            </div>

            <div className="ciq-field">
              <label htmlFor="set-program" className="ciq-field__label">
                <span>Academic program</span>
              </label>
              <input
                id="set-program"
                type="text"
                className={`ciq-input ${errors.program ? 'ciq-input--error' : ''}`}
                value={program}
                onChange={(e) => setProgram(e.target.value)}
              />
              {errors.program && (
                <span className="ciq-field__error" role="alert">
                  {errors.program}
                </span>
              )}
            </div>

            <div className="ciq-field">
              <label htmlFor="set-semester" className="ciq-field__label">
                <span>Semester / Term</span>
              </label>
              <input
                id="set-semester"
                type="text"
                className="ciq-input"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
              />
            </div>

            <div className="ciq-field">
              <label htmlFor="set-email" className="ciq-field__label">
                <span>Campus email</span>
              </label>
              <input
                id="set-email"
                type="email"
                className={`ciq-input ${errors.email ? 'ciq-input--error' : ''}`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {errors.email && (
                <span className="ciq-field__error" role="alert">
                  {errors.email}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
              <Button type="submit" variant="primary" size="md" leftIcon={<Save size={15} />}>
                Save Profile
              </Button>
            </div>
          </form>
        </Card>

        {/* Presentation Mode & Demo Data Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          <Card>
            <CardHeader
              title="Classroom Presentation Mode"
              subtitle="Clean, distraction-free view for live demonstrations"
              action={<Badge variant="accent" icon={<Monitor size={12} />}>Demo Ready</Badge>}
            />

            <div
              style={{
                padding: '0.95rem 1rem',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(15, 23, 42, 0.72)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                  Presentation Mode
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                  Hides the left sidebar, search bar, and notification chrome while keeping compact section pills for switching views.
                </div>
              </div>

              <Button
                type="button"
                role="switch"
                aria-checked={settings.presentationMode}
                variant={settings.presentationMode ? 'primary' : 'outline'}
                size="md"
                onClick={handleTogglePresentation}
              >
                {settings.presentationMode ? 'Enabled' : 'Enable'}
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Demo Data & Persistence"
              subtitle="Reset all modules back to clean demonstration defaults"
              action={<Badge variant="warning" icon={<Shield size={12} />}>LocalStorage + SQLite</Badge>}
            />

            <p style={{ margin: '0 0 1rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              CampusIQ persists Attendance, Study Planner, Assignments, Focus Timer, AI Assistant chat history, Digital Wellness, Achievements, and Profile Settings across refreshes.
            </p>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                paddingTop: '0.85rem',
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', color: 'var(--status-success)' }}>
                <CheckCircle2 size={15} />
                All 9 modules active
              </span>

              <Button
                variant="danger"
                size="md"
                leftIcon={<RotateCcw size={15} />}
                onClick={() => setConfirmResetOpen(true)}
              >
                Reset Demo Data
              </Button>
            </div>
          </Card>
        </div>
      </section>

      {/* Reset Confirmation Dialog */}
      {confirmResetOpen && (
        <div className="ciq-modal-backdrop" onClick={() => setConfirmResetOpen(false)}>
          <div
            className="ciq-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-demo-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ciq-modal__header">
              <h2 id="reset-demo-title" className="ciq-modal__title">
                Reset All Demo Data?
              </h2>
              <button
                type="button"
                className="ciq-collapse-btn"
                aria-label="Close reset dialog"
                onClick={() => setConfirmResetOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              This will restore default assignments, attendance (41/50), study plan, focus timer, chat history, wellness entries, achievements, and profile settings.
            </p>
            <div className="ciq-modal__footer">
              <Button variant="secondary" size="md" onClick={() => setConfirmResetOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" size="md" onClick={handleConfirmReset}>
                Confirm Reset
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
