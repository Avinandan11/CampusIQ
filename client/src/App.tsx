import { useEffect, useState } from 'react';
import {
  createDefaultAssignments,
  createDefaultStudyPlannerState,
  type AssignmentItem,
  type HealthResponse,
} from '@campusiq/shared';
import { apiRequest } from './api/client';
import { AppShell } from './components/layout/AppShell';
import type { NavSectionId } from './components/layout/navConfig';
import { ToastProvider, useToast } from './components/ui';
import { AchievementsProvider } from './context/AchievementsContext';
import { FocusTimerProvider } from './context/FocusTimerContext';
import { AchievementsPage } from './pages/AchievementsPage';
import { AssistantPage } from './pages/AssistantPage';
import { AssignmentsPage } from './pages/AssignmentsPage';
import { AttendancePage } from './pages/AttendancePage';
import { DashboardHome } from './pages/DashboardHome';
import { FocusTimerPage } from './pages/FocusTimerPage';
import { SettingsPage } from './pages/SettingsPage';
import { StudyPlannerPage } from './pages/StudyPlannerPage';
import { WellnessPage } from './pages/WellnessPage';
import {
  loadAssignmentsFromStorage,
  saveAssignmentsToStorage,
} from './utils/assignmentsStorage';
import {
  clearAllCampusIQStorage,
  DEFAULT_STUDENT_SETTINGS,
  loadSettingsFromStorage,
  saveSettingsToStorage,
  type StudentSettings,
} from './utils/settingsStorage';

interface CampusIQInnerProps {
  resetEpoch: number;
  onTriggerGlobalReset: () => void;
}

function CampusIQApp({ resetEpoch, onTriggerGlobalReset }: CampusIQInnerProps) {
  const { pushToast } = useToast();
  const [activeNav, setActiveNav] = useState<NavSectionId>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<AssignmentItem[]>(() =>
    loadAssignmentsFromStorage()
  );
  const [studentSettings, setStudentSettings] = useState<StudentSettings>(() =>
    loadSettingsFromStorage()
  );

  const handleAssignmentsChange = (next: AssignmentItem[]) => {
    setAssignments(next);
    saveAssignmentsToStorage(next);
  };

  const handleUpdateSettings = (next: StudentSettings) => {
    setStudentSettings(next);
    saveSettingsToStorage(next);
  };

  const handleTogglePresentationMode = () => {
    const nextMode = !studentSettings.presentationMode;
    handleUpdateSettings({ ...studentSettings, presentationMode: nextMode });
  };

  const handleResetAllDemoData = () => {
    clearAllCampusIQStorage();
    const defaultAssignments = createDefaultAssignments();
    saveAssignmentsToStorage(defaultAssignments);
    setAssignments(defaultAssignments);

    const defaultSettings = { ...DEFAULT_STUDENT_SETTINGS };
    saveSettingsToStorage(defaultSettings);
    setStudentSettings(defaultSettings);

    const defaultPlanner = createDefaultStudyPlannerState();
    void apiRequest('/api/study-planner', {
      method: 'PUT',
      body: JSON.stringify({ state: defaultPlanner }),
    }).catch(() => {});

    onTriggerGlobalReset();
    pushToast({
      title: 'Demo Data Reset',
      description: 'All CampusIQ modules have been restored to clean defaults.',
      variant: 'success',
    });
  };

  useEffect(() => {
    let active = true;
    apiRequest<HealthResponse>('/api/health')
      .then((data) => {
        if (active) {
          setHealth(data);
          setHealthError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setHealthError(err instanceof Error ? err.message : 'Unable to reach CampusIQ API');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const apiStatus = health ? 'connected' : healthError ? 'offline' : 'checking';

  return (
    <AchievementsProvider
      key={`ach-${resetEpoch}`}
      assignments={assignments}
      activeNav={activeNav}
    >
      <AppShell
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        apiStatus={apiStatus}
        assignments={assignments}
        studentSettings={studentSettings}
        onTogglePresentationMode={handleTogglePresentationMode}
      >
        {activeNav === 'dashboard' ? (
          <DashboardHome
            onNavigate={setActiveNav}
            assignments={assignments}
            studentSettings={studentSettings}
          />
        ) : activeNav === 'attendance' ? (
          <AttendancePage key={`att-${resetEpoch}`} />
        ) : activeNav === 'study-planner' ? (
          <StudyPlannerPage key={`sp-${resetEpoch}`} />
        ) : activeNav === 'assignments' ? (
          <AssignmentsPage
            assignments={assignments}
            onChangeAssignments={handleAssignmentsChange}
          />
        ) : activeNav === 'focus-timer' ? (
          <FocusTimerPage />
        ) : activeNav === 'ai-assistant' ? (
          <AssistantPage key={`ai-${resetEpoch}`} assignments={assignments} />
        ) : activeNav === 'digital-wellness' ? (
          <WellnessPage key={`dw-${resetEpoch}`} />
        ) : activeNav === 'achievements' ? (
          <AchievementsPage />
        ) : (
          <SettingsPage
            key={`set-${resetEpoch}`}
            settings={studentSettings}
            onUpdateSettings={handleUpdateSettings}
            onResetAllDemoData={handleResetAllDemoData}
          />
        )}
      </AppShell>
    </AchievementsProvider>
  );
}

export function App() {
  const [resetEpoch, setResetEpoch] = useState(0);

  return (
    <ToastProvider>
      <FocusTimerProvider key={`ft-${resetEpoch}`}>
        <CampusIQApp
          resetEpoch={resetEpoch}
          onTriggerGlobalReset={() => setResetEpoch((n) => n + 1)}
        />
      </FocusTimerProvider>
    </ToastProvider>
  );
}

export default App;
