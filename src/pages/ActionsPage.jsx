import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Search } from 'lucide-react';
import { daysUntil, todayISO, toPersianDigits } from '../dateUtils';
import { sortTasks, TASK_TYPES } from '../utils/helpers';
import { EmptyState, StatusPill } from '../components/UI';
import TaskRow from '../components/TaskRow';

export default function ActionsPage({
  allTasks,
  activeCases,
  caseMap,
  onOpenCase,
  onToggle,
  onStatus,
  onEditTask,
  onDeleteTask,
  onQuickAddTask
}) {
  const [typeFilter, setTypeFilter] = useState('همه');
  const [showCompleted, setShowCompleted] = useState(false);
  const [query, setQuery] = useState('');

  const visibleCaseIds = useMemo(() => new Set(activeCases.map((c) => c.id)), [activeCases]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('fa');
    return sortTasks(
      allTasks.filter((t) => {
        if (!visibleCaseIds.has(t.caseId)) return false;
        if (!showCompleted && t.status === 'انجام‌شده') return false;
        if (typeFilter !== 'همه' && (t.taskType || 'اقدام') !== typeFilter) return false;
        if (q) {
          const c = caseMap.find((x) => x.id === t.caseId);
          const hay = [t.title, t.statutoryBasis, c?.title, c?.clientName].join(' ').toLocaleLowerCase('fa');
          if (!hay.includes(q)) return false;
        }
        return true;
      })
    );
  }, [allTasks, visibleCaseIds, showCompleted, typeFilter, query, caseMap]);

  const openOnly = filtered.filter((t) => t.status !== 'انجام‌شده');
  const completedOnly = filtered.filter((t) => t.status === 'انجام‌شده');

  const overdue = openOnly.filter((t) => t.dueDate && daysUntil(t.dueDate) < 0);
  const today = openOnly.filter((t) => t.dueDate === todayISO());
  const soon = openOnly.filter((t) => t.dueDate && daysUntil(t.dueDate) > 0 && daysUntil(t.dueDate) <= 7);
  const later = openOnly.filter((t) => t.dueDate && daysUntil(t.dueDate) > 7);
  const noDate = openOnly.filter((t) => !t.dueDate);

  const groups = [
    { title: 'عقب‌افتاده', items: overdue, tone: 'red' },
    { title: 'سررسید امروز', items: today, tone: 'gold' },
    { title: 'هفت روز آینده', items: soon, tone: 'blue' },
    { title: 'بیش از هفت روز آینده', items: later, tone: 'neutral' },
    { title: 'بدون موعد مشخص', items: noDate, tone: 'neutral' }
  ];

  if (showCompleted) {
    groups.push({ title: 'انجام‌شده‌ها', items: completedOnly, tone: 'green' });
  }

  return (
    <div className="page-content">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">TASKS & DEADLINES CENTER</p>
          <h2>مرکز اقدامات و مواعد قضایی</h2>
          <p>پیگیری یکپارچه مهلت‌های قانونی، جلسات رسیدگی و اقدامات اداری همه پرونده‌ها.</p>
        </div>
        <div className="row-actions">
          {overdue.length > 0 && (
            <div className="action-counter">
              <strong>{toPersianDigits(overdue.length)}</strong>
              <span>عقب‌افتاده</span>
            </div>
          )}
          <button
            type="button"
            className="button button-primary"
            onClick={() => onQuickAddTask?.()}
            disabled={!activeCases.length}
          >
            <Plus size={16} /> ثبت اقدام جدید
          </button>
        </div>
      </section>

      <div className="filter-bar">
        <div className="search-box">
          <Search size={17} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="جست‌وجو در عنوان اقدام، مبنای قانونی یا نام پرونده…" />
        </div>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="همه">همه انواع پیگیری</option>
          {TASK_TYPES.map((tp) => (
            <option key={tp}>{tp}</option>
          ))}
        </select>
        <label className="check-pill">
          <input type="checkbox" checked={showCompleted} onChange={(e) => setShowCompleted(e.target.checked)} />
          <span>نمایش انجام‌شده‌ها</span>
        </label>
      </div>

      {filtered.length ? (
        groups
          .filter((g) => g.items.length > 0 || g.title === 'عقب‌افتاده' || g.title === 'سررسید امروز')
          .map((group) => (
            <section className="panel action-group" key={group.title}>
              <div className="panel-heading">
                <div>
                  <h3>{group.title}</h3>
                  <p>{toPersianDigits(group.items.length)} مورد</p>
                </div>
                <StatusPill tone={group.tone}>{group.items.length ? `${toPersianDigits(group.items.length)} مورد` : 'پاک'}</StatusPill>
              </div>
              {group.items.length ? (
                <div className="task-list">
                  {group.items.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      cases={caseMap}
                      onOpenCase={onOpenCase}
                      onToggle={onToggle}
                      onStatus={onStatus}
                      onEdit={onEditTask}
                      onDelete={onDeleteTask}
                    />
                  ))}
                </div>
              ) : (
                <p className="muted small-space">موردی در این دسته ثبت نشده است.</p>
              )}
            </section>
          ))
      ) : (
        <div className="panel">
          <EmptyState
            icon={CheckCircle2}
            title="اقدام بازی یافت نشد"
            detail="همه اقدامات انجام شده‌اند یا هنوز اقدامی برای پرونده‌های فعال ثبت نشده است."
            action={
              activeCases.length > 0 && (
                <button type="button" className="button button-primary" onClick={() => onQuickAddTask?.()}>
                  <Plus size={15} /> ثبت اقدام جدید
                </button>
              )
            }
          />
        </div>
      )}
    </div>
  );
}
