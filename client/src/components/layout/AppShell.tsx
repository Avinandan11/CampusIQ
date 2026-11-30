import { useState, type ReactNode } from 'react';
import { Minimize2 } from 'lucide-react';
import type { AssignmentItem } from '@campusiq/shared';
import type { StudentSettings } from '../../utils/settingsStorage';
import { BrandLogo, Button } from '../ui';
import { NAV_ITEMS, type NavSectionId } from './navConfig';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';

export interface AppShellProps {
  activeNav: NavSectionId;
  onSelectNav: (id: NavSectionId) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  apiStatus: 'checking' | 'connected' | 'offline';
  assignments: AssignmentItem[];
  studentSettings: StudentSettings;
  onTogglePresentationMode: () => void;
  children: ReactNode;
}

export function AppShell({
  activeNav,
  onSelectNav,
  searchQuery,
  onSearchChange,
  apiStatus,
  assignments,
  studentSettings,
  onTogglePresentationMode,
  children,
}: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (studentSettings.presentationMode) {
    return (
      <div className="ciq-shell" data-presentation="true">
        <div className="ciq-main-wrap">
          <header className="ciq-presenter-bar" aria-label="Presentation navigation">
            <BrandLogo />
            <nav className="ciq-presenter-nav" aria-label="Presentation module switcher">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`ciq-presenter-pill ${
                    item.id === activeNav ? 'ciq-presenter-pill--active' : ''
                  }`}
                  onClick={() => onSelectNav(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Minimize2 size={14} />}
              onClick={onTogglePresentationMode}
            >
              Exit Presentation
            </Button>
          </header>
          <main className="ciq-content">{children}</main>
        </div>
      </div>
    );
  }

  return (
    <div className="ciq-shell">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={onSelectNav}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        apiStatus={apiStatus}
      />

      <div className="ciq-main-wrap">
        <TopHeader
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={onSelectNav}
          assignments={assignments}
          studentSettings={studentSettings}
          onTogglePresentationMode={onTogglePresentationMode}
        />
        <main className="ciq-content">{children}</main>
      </div>
    </div>
  );
}
