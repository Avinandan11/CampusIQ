import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  computeAssignmentStats,
  filterAndSortAssignments,
  formatDueDateLabel,
  formatIsoDateLocal,
  getUpcomingPendingAssignments,
  isAssignmentOverdue,
  validateAssignmentDraft,
  type AssignmentDraft,
  type AssignmentItem,
  type AssignmentPriority,
  type AssignmentSortOrder,
  type AssignmentViewFilter,
} from '@campusiq/shared';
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
import './assignments.css';

export interface AssignmentsPageProps {
  assignments: AssignmentItem[];
  onChangeAssignments: (next: AssignmentItem[]) => void;
}

const PRIORITY_BADGE: Record<AssignmentPriority, BadgeVariant> = {
  High: 'danger',
  Medium: 'warning',
  Low: 'cyan',
};

const EMPTY_DRAFT = (defaultDate: string): AssignmentDraft => ({
  title: '',
  subject: '',
  dueDate: defaultDate,
  priority: 'Medium',
  description: '',
});

export function AssignmentsPage({
  assignments,
  onChangeAssignments,
}: AssignmentsPageProps) {
  const { pushToast } = useToast();
  const todayIso = useMemo(() => formatIsoDateLocal(new Date()), []);

  const [view, setView] = useState<AssignmentViewFilter>('all');
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<AssignmentSortOrder>('asc');

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<AssignmentDraft>(() => EMPTY_DRAFT(todayIso));
  const [draftErrors, setDraftErrors] = useState<Partial<Record<keyof AssignmentDraft, string>>>({});

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<AssignmentItem | null>(null);

  useEffect(() => {
    if (!modalOpen && !deleteTarget) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalOpen(false);
        setDeleteTarget(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [modalOpen, deleteTarget]);

  const stats = useMemo(
    () => computeAssignmentStats(assignments, todayIso),
    [assignments, todayIso]
  );

  const uniqueSubjects = useMemo(
    () => Array.from(new Set(assignments.map((a) => a.subject))).sort((a, b) => a.localeCompare(b)),
    [assignments]
  );

  const visibleAssignments = useMemo(
    () =>
      filterAndSortAssignments(assignments, {
        view,
        search,
        subject: subjectFilter,
        sortOrder,
        todayIso,
      }),
    [assignments, view, search, subjectFilter, sortOrder, todayIso]
  );

  const upcomingDeadlines = useMemo(
    () => getUpcomingPendingAssignments(assignments, todayIso, 3),
    [assignments, todayIso]
  );

  const openCreateModal = () => {
    setEditingId(null);
    setDraft(EMPTY_DRAFT(todayIso));
    setDraftErrors({});
    setModalOpen(true);
  };

  const openEditModal = (item: AssignmentItem) => {
    setEditingId(item.id);
    setDraft({
      title: item.title,
      subject: item.subject,
      dueDate: item.dueDate,
      priority: item.priority,
      description: item.description,
    });
    setDraftErrors({});
    setModalOpen(true);
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateAssignmentDraft(draft);
    if (!validation.valid) {
      setDraftErrors(validation.errors);
      return;
    }

    const now = new Date().toISOString();
    if (editingId) {
      const updated = assignments.map((item) =>
        item.id === editingId
          ? {
              ...item,
              title: draft.title.trim(),
              subject: draft.subject.trim(),
              dueDate: draft.dueDate,
              priority: draft.priority,
              description: draft.description.trim(),
              updatedAt: now,
            }
          : item
      );
      onChangeAssignments(updated);
      pushToast({
        title: 'Assignment Updated',
        description: `"${draft.title.trim()}" changes saved.`,
        variant: 'success',
      });
    } else {
      const created: AssignmentItem = {
        id: `asg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: draft.title.trim(),
        subject: draft.subject.trim(),
        dueDate: draft.dueDate,
        priority: draft.priority,
        description: draft.description.trim(),
        completed: false,
        createdAt: now,
        updatedAt: now,
      };
      onChangeAssignments([created, ...assignments]);
      pushToast({
        title: 'Assignment Created',
        description: `"${created.title}" added to ${created.subject}.`,
        variant: 'success',
      });
    }

    setModalOpen(false);
    setEditingId(null);
  };

  const handleToggleCompleted = (id: string) => {
    const target = assignments.find((a) => a.id === id);
    if (!target) return;
    const nextCompleted = !target.completed;
    const updated = assignments.map((item) =>
      item.id === id
        ? { ...item, completed: nextCompleted, updatedAt: new Date().toISOString() }
        : item
    );
    onChangeAssignments(updated);
    pushToast({
      title: nextCompleted ? 'Assignment Completed' : 'Marked Pending',
      description: target.title,
      variant: nextCompleted ? 'success' : 'info',
      durationMs: 2400,
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const filtered = assignments.filter((item) => item.id !== deleteTarget.id);
    onChangeAssignments(filtered);
    pushToast({
      title: 'Assignment Deleted',
      description: `Removed "${deleteTarget.title}".`,
      variant: 'info',
    });
    setDeleteTarget(null);
  };

  const clearFilters = () => {
    setView('all');
    setSearch('');
    setSubjectFilter('all');
  };

  const tabCounts: Record<AssignmentViewFilter, number> = {
    all: stats.total,
    pending: stats.pending,
    completed: stats.completed,
    overdue: stats.overdue,
  };

  return (
    <div className="ciq-asg">
      <PageHeader
        eyebrow="Module 6 · Coursework & Deadlines"
        eyebrowIcon={<ClipboardList size={13} />}
        title="Assignment Manager"
        subtitle="Track coursework deadlines, prioritize submissions, flag overdue tasks, and sync your pending queue automatically with the Dashboard."
        actions={
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus size={16} />}
            onClick={openCreateModal}
          >
            New Assignment
          </Button>
        }
      />

      {/* Completion Statistics */}
      <section className="ciq-grid-4" aria-label="Assignment statistics">
        <StatCard
          label="Total Assignments"
          value={String(stats.total)}
          icon={<ClipboardList size={18} />}
          badge={<Badge variant="accent">Tracked</Badge>}
          footerLeft="Across subjects"
          footerRight={`${uniqueSubjects.length} subjects`}
        />
        <StatCard
          label="Pending"
          value={String(stats.pending)}
          icon={<Clock size={18} />}
          badge={<Badge variant="warning">Active</Badge>}
          footerLeft="Remaining tasks"
          footerRight="Synced to Dashboard"
        />
        <StatCard
          label="Completed"
          value={String(stats.completed)}
          icon={<CheckCircle2 size={18} />}
          badge={<Badge variant="success">{stats.completionPct}%</Badge>}
          footerLeft="Completion rate"
          footerRight={`${stats.completed}/${stats.total}`}
        />
        <StatCard
          label="Overdue"
          value={String(stats.overdue)}
          icon={<AlertCircle size={18} />}
          badge={
            <Badge variant={stats.overdue > 0 ? 'danger' : 'success'}>
              {stats.overdue > 0 ? 'Action Needed' : 'Clear'}
            </Badge>
          }
          footerLeft="Past deadline"
          footerRight="Incomplete"
        />
      </section>

      {/* Progress & Upcoming Deadlines */}
      <section className="ciq-asg-overview">
        <Card>
          <CardHeader
            title="Completion Progress"
            subtitle="Overall coursework completion across all tracked assignments"
            action={<Badge variant="cyan">{stats.completionPct}% complete</Badge>}
          />
          <ProgressBar
            label={`${stats.completed} of ${stats.total} assignments completed`}
            value={stats.completionPct}
            valueLabel={`${stats.completionPct}%`}
            tone={stats.completionPct === 100 && stats.total > 0 ? 'success' : 'cyan'}
          />
        </Card>

        <Card>
          <CardHeader
            title="Upcoming Deadlines"
            subtitle="Next pending submissions ordered by deadline"
            action={<Badge variant="accent">{upcomingDeadlines.length} shown</Badge>}
          />
          {upcomingDeadlines.length === 0 ? (
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              No upcoming pending deadlines right now.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {upcomingDeadlines.map((item) => {
                const overdue = isAssignmentOverdue(item, todayIso);
                return (
                  <div key={item.id} className="ciq-asg-deadline-row">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{item.title}</div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {item.subject} · {formatDueDateLabel(item.dueDate, todayIso)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      {overdue && <Badge variant="danger">Overdue</Badge>}
                      <Badge variant={PRIORITY_BADGE[item.priority]}>{item.priority}</Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </section>

      {/* Main Workspace Card */}
      <Card>
        <div className="ciq-asg-controls">
          <div className="ciq-tabs" role="tablist" aria-label="Assignment views">
            {(
              [
                ['all', 'All'],
                ['pending', 'Pending'],
                ['completed', 'Completed'],
                ['overdue', 'Overdue'],
              ] as Array<[AssignmentViewFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={view === key}
                className={`ciq-tab ${view === key ? 'ciq-tab--active' : ''}`}
                onClick={() => setView(key)}
              >
                <span>{label}</span>
                <span className="ciq-tab__count tabular-nums">{tabCounts[key]}</span>
              </button>
            ))}
          </div>

          <div className="ciq-asg-filters">
            <div className="ciq-asg-search">
              <Search size={15} className="ciq-asg-search__icon" aria-hidden="true" />
              <input
                type="search"
                className="ciq-asg-search__input"
                placeholder="Search assignments…"
                aria-label="Search assignments"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="ciq-asg-select"
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
            >
              <option value="all">All subjects</option>
              {uniqueSubjects.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>

            <Button
              variant="secondary"
              size="md"
              leftIcon={<ArrowUpDown size={15} />}
              onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
            >
              {sortOrder === 'asc' ? 'Deadline: Earliest' : 'Deadline: Latest'}
            </Button>
          </div>
        </div>

        {/* Empty State or Assignment List */}
        {assignments.length === 0 ? (
          <div className="ciq-empty-state">
            <div className="ciq-empty-state__icon" aria-hidden="true">
              <ClipboardCheck size={24} />
            </div>
            <h3 className="ciq-empty-state__title">No assignments yet</h3>
            <p className="ciq-empty-state__desc">
              Create your first assignment with a due date and priority to track coursework and sync upcoming deadlines to your Dashboard.
            </p>
            <Button variant="primary" size="md" leftIcon={<Plus size={16} />} onClick={openCreateModal}>
              Create First Assignment
            </Button>
          </div>
        ) : visibleAssignments.length === 0 ? (
          <div className="ciq-empty-state">
            <div className="ciq-empty-state__icon" aria-hidden="true">
              <Search size={22} />
            </div>
            <h3 className="ciq-empty-state__title">No matching assignments</h3>
            <p className="ciq-empty-state__desc">
              No assignments matched your current view, subject filter, or search query.
            </p>
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              Clear Filters
            </Button>
          </div>
        ) : (
          <div className="ciq-asg-list">
            {visibleAssignments.map((item) => {
              const overdue = isAssignmentOverdue(item, todayIso);
              return (
                <article
                  key={item.id}
                  className={`ciq-asg-row ${overdue ? 'ciq-asg-row--overdue' : ''} ${
                    item.completed ? 'ciq-asg-row--completed' : ''
                  }`}
                >
                  <div className="ciq-asg-row__left">
                    <button
                      type="button"
                      className={`ciq-task-check ${item.completed ? 'ciq-task-check--done' : ''}`}
                      aria-label={`Mark "${item.title}" as ${
                        item.completed ? 'pending' : 'completed'
                      }`}
                      onClick={() => handleToggleCompleted(item.id)}
                    >
                      {item.completed ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                    </button>

                    <div style={{ minWidth: 0 }}>
                      <h3
                        className={`ciq-asg-row__title ${
                          item.completed ? 'ciq-asg-row__title--done' : ''
                        }`}
                      >
                        {item.title}
                      </h3>

                      {item.description && (
                        <p className="ciq-asg-row__desc">{item.description}</p>
                      )}

                      <div className="ciq-asg-row__meta">
                        <Badge variant="default">{item.subject}</Badge>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                          <Calendar size={13} />
                          <span>{formatDueDateLabel(item.dueDate, todayIso)}</span>
                        </span>
                        <Badge variant={PRIORITY_BADGE[item.priority]}>{item.priority}</Badge>
                        {overdue && <Badge variant="danger">Overdue</Badge>}
                        {item.completed && <Badge variant="success">Completed</Badge>}
                      </div>
                    </div>
                  </div>

                  <div className="ciq-asg-row__actions">
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Pencil size={14} />}
                      aria-label={`Edit ${item.title}`}
                      onClick={() => openEditModal(item)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      leftIcon={<Trash2 size={14} />}
                      aria-label={`Delete ${item.title}`}
                      onClick={() => setDeleteTarget(item)}
                    >
                      Delete
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Card>

      {/* Create / Edit Assignment Modal */}
      {modalOpen && (
        <div
          className="ciq-modal-backdrop"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="ciq-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="asg-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ciq-modal__header">
              <h2 id="asg-modal-title" className="ciq-modal__title">
                {editingId ? 'Edit Assignment' : 'Create Assignment'}
              </h2>
              <button
                type="button"
                className="ciq-collapse-btn"
                aria-label="Close assignment modal"
                onClick={() => setModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveDraft} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div className="ciq-field">
                <label htmlFor="asg-title" className="ciq-field__label">
                  <span>Title</span>
                </label>
                <input
                  id="asg-title"
                  type="text"
                  className={`ciq-input ${draftErrors.title ? 'ciq-input--error' : ''}`}
                  placeholder="e.g., Operating Systems Lab 2"
                  value={draft.title}
                  onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                />
                {draftErrors.title && <span className="ciq-field__error">{draftErrors.title}</span>}
              </div>

              <div className="ciq-asg-form-row">
                <div className="ciq-field">
                  <label htmlFor="asg-subject" className="ciq-field__label">
                    <span>Subject</span>
                  </label>
                  <input
                    id="asg-subject"
                    type="text"
                    className={`ciq-input ${draftErrors.subject ? 'ciq-input--error' : ''}`}
                    placeholder="e.g., CS 410"
                    value={draft.subject}
                    onChange={(e) => setDraft((prev) => ({ ...prev, subject: e.target.value }))}
                  />
                  {draftErrors.subject && (
                    <span className="ciq-field__error">{draftErrors.subject}</span>
                  )}
                </div>

                <div className="ciq-field">
                  <label htmlFor="asg-due" className="ciq-field__label">
                    <span>Due date</span>
                  </label>
                  <input
                    id="asg-due"
                    type="date"
                    className={`ciq-input ${draftErrors.dueDate ? 'ciq-input--error' : ''}`}
                    value={draft.dueDate}
                    onChange={(e) => setDraft((prev) => ({ ...prev, dueDate: e.target.value }))}
                  />
                  {draftErrors.dueDate && (
                    <span className="ciq-field__error">{draftErrors.dueDate}</span>
                  )}
                </div>
              </div>

              <div className="ciq-field">
                <label htmlFor="asg-priority" className="ciq-field__label">
                  <span>Priority</span>
                </label>
                <select
                  id="asg-priority"
                  className="ciq-select"
                  value={draft.priority}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      priority: e.target.value as AssignmentPriority,
                    }))
                  }
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>

              <div className="ciq-field">
                <label htmlFor="asg-desc" className="ciq-field__label">
                  <span>Description (optional)</span>
                </label>
                <textarea
                  id="asg-desc"
                  className="ciq-textarea"
                  placeholder="Submission notes, rubric details, or checklist…"
                  value={draft.description}
                  onChange={(e) => setDraft((prev) => ({ ...prev, description: e.target.value }))}
                />
              </div>

              <div className="ciq-modal__footer">
                <Button variant="secondary" size="md" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="md">
                  {editingId ? 'Save Changes' : 'Create Assignment'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="ciq-modal-backdrop"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="ciq-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="asg-delete-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ciq-modal__header">
              <h2 id="asg-delete-title" className="ciq-modal__title">
                Delete Assignment?
              </h2>
              <button
                type="button"
                className="ciq-collapse-btn"
                aria-label="Close confirmation modal"
                onClick={() => setDeleteTarget(null)}
              >
                <X size={16} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              Are you sure you want to permanently delete{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{deleteTarget.title}</strong>? This
              action cannot be undone.
            </p>
            <div className="ciq-modal__footer">
              <Button variant="secondary" size="md" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" size="md" onClick={handleConfirmDelete}>
                Confirm Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
