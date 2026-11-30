import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Menu,
  Monitor,
  Search,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  analyzeAttendance,
  computeAssignmentStats,
  formatIsoDateLocal,
  type AssignmentItem,
} from '@campusiq/shared';
import { Badge, Button, useToast } from '../ui';
import { loadAttendanceFromStorage } from '../../utils/attendanceStorage';
import { getInitials, type StudentSettings } from '../../utils/settingsStorage';
import { NAV_ITEMS, type NavSectionId } from './navConfig';

export interface TopHeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onOpenMobileMenu: () => void;
  onNavigate: (id: NavSectionId) => void;
  assignments: AssignmentItem[];
  studentSettings: StudentSettings;
  onTogglePresentationMode: () => void;
}

interface SearchHit {
  id: string;
  label: string;
  meta: string;
  target: NavSectionId;
}

export function TopHeader({
  searchQuery,
  onSearchChange,
  onOpenMobileMenu,
  onNavigate,
  assignments,
  studentSettings,
  onTogglePresentationMode,
}: TopHeaderProps) {
  const { pushToast } = useToast();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [notificationsCleared, setNotificationsCleared] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLFormElement>(null);
  const headerRightRef = useRef<HTMLDivElement>(null);

  const todayIso = useMemo(() => formatIsoDateLocal(new Date()), []);

  const liveNotifications = useMemo(() => {
    const asgStats = computeAssignmentStats(assignments, todayIso);
    const att = analyzeAttendance(loadAttendanceFromStorage());
    const items: Array<{ id: string; title: string; detail: string; time: string; target: NavSectionId }> = [];

    if (asgStats.overdue > 0) {
      items.push({
        id: 'notif-overdue',
        title: `${asgStats.overdue} Overdue Assignment${asgStats.overdue === 1 ? '' : 's'}`,
        detail: `${asgStats.pending} pending total in Assignment Manager.`,
        time: 'Action',
        target: 'assignments',
      });
    } else if (asgStats.pending > 0) {
      items.push({
        id: 'notif-pending',
        title: `${asgStats.pending} Pending Assignments`,
        detail: `${asgStats.completed} completed so far.`,
        time: 'Active',
        target: 'assignments',
      });
    }

    if (att.currentPercentage !== null) {
      items.push({
        id: 'notif-att',
        title: `Attendance: ${att.currentPercentage.toFixed(1)}% (${att.statusLabel})`,
        detail:
          att.status === 'safe'
            ? `Safe buffer of ${att.maxMissable ?? 0} missable classes.`
            : att.statusExplanation,
        time: 'Live',
        target: 'attendance',
      });
    }

    return items;
  }, [assignments, todayIso]);

  const unreadCount = notificationsCleared ? 0 : liveNotifications.length;

  const searchHits = useMemo<SearchHit[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const navHits: SearchHit[] = NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    ).map((item) => ({
      id: `nav-${item.id}`,
      label: item.label,
      meta: 'Module',
      target: item.id,
    }));

    const assignmentHits: SearchHit[] = assignments
      .filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.subject.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .map((a) => ({
        id: `asg-${a.id}`,
        label: a.title,
        meta: `${a.subject} · Assignment`,
        target: 'assignments',
      }));

    return [...navHits, ...assignmentHits].slice(0, 6);
  }, [searchQuery, assignments]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const targetNode = event.target as Node;
      if (headerRightRef.current && !headerRightRef.current.contains(targetNode)) {
        setNotifOpen(false);
        setProfileOpen(false);
      }
      if (searchWrapRef.current && !searchWrapRef.current.contains(targetNode)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectSearchHit = (hit: SearchHit) => {
    onNavigate(hit.target);
    onSearchChange('');
    setSearchFocused(false);
  };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (searchHits.length > 0) {
      handleSelectSearchHit(searchHits[0]!);
      return;
    }
    const q = searchQuery.trim();
    if (!q) return;
    pushToast({
      title: 'No Direct Match',
      description: `No modules or assignments matched "${q}".`,
      variant: 'info',
      durationMs: 2400,
    });
  };

  const initials = getInitials(studentSettings.studentName);

  return (
    <header className="ciq-topbar">
      <div className="ciq-topbar__left">
        <button
          type="button"
          className="ciq-mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={19} />
        </button>

        <form
          ref={searchWrapRef}
          className="ciq-search"
          onSubmit={handleSearchSubmit}
          role="search"
        >
          <Search size={16} className="ciq-search__icon" aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            className="ciq-search__input"
            placeholder="Jump to module or search assignments…"
            aria-label="Search CampusIQ"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setSearchFocused(true);
            }}
          />
          <kbd className="ciq-search__kbd">Ctrl K</kbd>

          {searchFocused && searchHits.length > 0 && (
            <div className="ciq-search-dropdown" role="listbox" aria-label="Search results">
              {searchHits.map((hit) => (
                <button
                  key={hit.id}
                  type="button"
                  role="option"
                  aria-selected="false"
                  className="ciq-search-result"
                  onClick={() => handleSelectSearchHit(hit)}
                >
                  <span>{hit.label}</span>
                  <Badge variant="cyan">{hit.meta}</Badge>
                </button>
              ))}
            </div>
          )}
        </form>
      </div>

      <div className="ciq-topbar__right" ref={headerRightRef}>
        <button
          type="button"
          className="ciq-icon-btn"
          aria-label="Toggle presentation mode"
          title="Presentation Mode"
          onClick={onTogglePresentationMode}
        >
          <Monitor size={17} />
        </button>

        {/* Notifications Popover */}
        <div className="ciq-popover-anchor">
          <button
            type="button"
            className="ciq-icon-btn"
            aria-label="Notifications"
            aria-expanded={notifOpen}
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
          >
            <Bell size={18} />
            {unreadCount > 0 && <span className="ciq-notif-dot" aria-hidden="true" />}
          </button>

          {notifOpen && (
            <div className="ciq-popover" role="dialog" aria-label="Notifications panel">
              <div className="ciq-popover__title">
                <span>Notifications</span>
                <Badge variant="cyan">{unreadCount} active</Badge>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {liveNotifications.length === 0 ? (
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    All caught up — no active alerts.
                  </p>
                ) : (
                  liveNotifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="ciq-popover__item"
                      style={{ width: '100%', textAlign: 'left', background: 'transparent', cursor: 'pointer' }}
                      onClick={() => {
                        setNotifOpen(false);
                        onNavigate(item.target);
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                          fontSize: '0.82rem',
                          fontWeight: 600,
                        }}
                      >
                        <span>{item.title}</span>
                        <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                          {item.time}
                        </span>
                      </div>
                      <p
                        style={{
                          margin: '0.2rem 0 0',
                          fontSize: '0.77rem',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {item.detail}
                      </p>
                    </button>
                  ))
                )}
              </div>
              {unreadCount > 0 && (
                <div style={{ marginTop: '0.75rem', display: 'flex', justifyContent: 'flex-end' }}>
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<Check size={14} />}
                    onClick={() => {
                      setNotificationsCleared(true);
                      setNotifOpen(false);
                      pushToast({
                        title: 'All Caught Up',
                        description: 'Notifications marked as read.',
                        variant: 'success',
                      });
                    }}
                  >
                    Mark all read
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Profile Avatar Menu */}
        <div className="ciq-popover-anchor">
          <button
            type="button"
            className="ciq-avatar-btn"
            aria-label="Student profile menu"
            aria-expanded={profileOpen}
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
          >
            <span className="ciq-avatar" aria-hidden="true">
              {initials}
            </span>
            <div className="ciq-avatar-meta">
              <span className="ciq-avatar-meta__name">{studentSettings.studentName}</span>
              <span className="ciq-avatar-meta__role">{studentSettings.program}</span>
            </div>
          </button>

          {profileOpen && (
            <div className="ciq-popover" role="dialog" aria-label="Profile quick menu">
              <div className="ciq-popover__title">
                <span>{studentSettings.studentName}</span>
                <Badge variant="accent" icon={<Sparkles size={11} />}>
                  Active
                </Badge>
              </div>
              <p
                style={{
                  margin: '0 0 0.85rem',
                  fontSize: '0.78rem',
                  color: 'var(--text-secondary)',
                }}
              >
                {studentSettings.program} · {studentSettings.semester}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<UserCheck size={14} />}
                  onClick={() => {
                    setProfileOpen(false);
                    onNavigate('settings');
                  }}
                >
                  Open Settings
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Monitor size={14} />}
                  onClick={() => {
                    setProfileOpen(false);
                    onTogglePresentationMode();
                  }}
                >
                  Presentation Mode
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
