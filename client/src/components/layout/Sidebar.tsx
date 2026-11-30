import { useEffect } from 'react';
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { BrandLogo } from '../ui';
import { NAV_ITEMS, type NavItem, type NavSectionId } from './navConfig';

export interface SidebarProps {
  activeNav: NavSectionId;
  onSelectNav: (id: NavSectionId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  apiStatus: 'checking' | 'connected' | 'offline';
}

const GROUPS: Array<NavItem['group']> = ['Overview', 'Intelligence', 'System'];

function NavList({
  activeNav,
  onSelect,
  collapsed,
}: {
  activeNav: NavSectionId;
  onSelect: (id: NavSectionId) => void;
  collapsed: boolean;
}) {
  return (
    <nav className="ciq-sidebar__nav" aria-label="Primary Navigation">
      {GROUPS.map((group) => {
        const items = NAV_ITEMS.filter((item) => item.group === group);
        return (
          <div key={group} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <div className="ciq-nav-section-label">{collapsed ? '•••' : group}</div>
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = item.id === activeNav;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className={`ciq-nav-item ${isActive ? 'ciq-nav-item--active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  title={collapsed ? item.label : undefined}
                >
                  <span className="ciq-nav-item__icon" aria-hidden="true">
                    <Icon size={18} strokeWidth={2} />
                  </span>
                  {!collapsed && <span className="ciq-nav-item__label">{item.label}</span>}
                  {!collapsed && item.badge && (
                    <span className="ciq-nav-item__badge">{item.badge}</span>
                  )}
                </button>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

function ApiStatusChip({
  apiStatus,
  collapsed,
}: {
  apiStatus: 'checking' | 'connected' | 'offline';
  collapsed: boolean;
}) {
  const dotClass =
    apiStatus === 'connected'
      ? 'ciq-status-dot--ok'
      : apiStatus === 'checking'
        ? 'ciq-status-dot--warn'
        : 'ciq-status-dot--error';

  const label =
    apiStatus === 'connected'
      ? 'API & SQLite Online'
      : apiStatus === 'checking'
        ? 'Connecting API…'
        : 'API Offline';

  return (
    <div className="ciq-health-chip" title={collapsed ? label : undefined}>
      <span className={`ciq-status-dot ${dotClass}`} aria-hidden="true" />
      {!collapsed && <span>{label}</span>}
    </div>
  );
}

export function Sidebar({
  activeNav,
  onSelectNav,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  apiStatus,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const handleMobileSelect = (id: NavSectionId) => {
    onSelectNav(id);
    onCloseMobile();
  };

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside className={`ciq-sidebar ${collapsed ? 'ciq-sidebar--collapsed' : ''}`}>
        <div className="ciq-sidebar__header">
          <BrandLogo compact={collapsed} />
          {!collapsed && (
            <button
              type="button"
              className="ciq-collapse-btn"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose size={16} />
            </button>
          )}
        </div>

        {collapsed && (
          <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '0.65rem' }}>
            <button
              type="button"
              className="ciq-collapse-btn"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <PanelLeftOpen size={16} />
            </button>
          </div>
        )}

        <NavList activeNav={activeNav} onSelect={onSelectNav} collapsed={collapsed} />

        <div className="ciq-sidebar__footer">
          <ApiStatusChip apiStatus={apiStatus} collapsed={collapsed} />
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      <div
        className={`ciq-mobile-backdrop ${mobileOpen ? 'ciq-mobile-backdrop--open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden={!mobileOpen}
      />
      <aside
        className={`ciq-mobile-drawer ${mobileOpen ? 'ciq-mobile-drawer--open' : ''}`}
        aria-label="Mobile Navigation"
        aria-hidden={!mobileOpen}
      >
        <div className="ciq-sidebar__header">
          <BrandLogo />
          <button
            type="button"
            className="ciq-collapse-btn"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <X size={16} />
          </button>
        </div>
        <NavList activeNav={activeNav} onSelect={handleMobileSelect} collapsed={false} />
        <div className="ciq-sidebar__footer">
          <ApiStatusChip apiStatus={apiStatus} collapsed={false} />
        </div>
      </aside>
    </>
  );
}
