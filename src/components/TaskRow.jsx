import React from 'react';
import { CalendarClock, Check, ChevronLeft, Clock3, Pencil, Trash2 } from 'lucide-react';
import { daysUntil, formatCountdown, formatDate, toPersianDigits } from '../dateUtils';
import { TASK_STATUSES, taskUrgency } from '../utils/helpers';
import { IconButton, StatusPill } from './UI';

export default function TaskRow({
  task,
  cases = [],
  onOpenCase,
  onToggle,
  onStatus,
  onEdit,
  onDelete,
  compact = false
}) {
  const caseItem = cases.find((item) => item.id === task.caseId);
  const urgency = taskUrgency(task);
  const tone =
    urgency === 'عقب‌افتاده' || urgency === 'امروز'
      ? 'red'
      : urgency === 'فوری'
      ? 'gold'
      : urgency === 'نزدیک'
      ? 'blue'
      : urgency === 'انجام‌شده'
      ? 'green'
      : 'neutral';
  const remaining = task.dueDate && task.status !== 'انجام‌شده' ? daysUntil(task.dueDate) : null;

  return (
    <article
      className={`task-row ${compact ? 'task-row-compact' : ''} ${
        task.status === 'انجام‌شده' ? 'task-complete' : ''
      } ${urgency === 'عقب‌افتاده' ? 'task-overdue' : ''}`}
    >
      <button
        type="button"
        className={`task-check ${task.status === 'انجام‌شده' ? 'checked' : ''}`}
        onClick={() => onToggle?.(task)}
        title={task.status === 'انجام‌شده' ? 'بازگشایی اقدام' : 'علامت‌گذاری به‌عنوان انجام‌شده'}
      >
        {task.status === 'انجام‌شده' && <Check size={14} />}
      </button>

      <div className="task-row-copy">
        <div className="task-title-line">
          <strong>{task.title}</strong>
          {task.taskType && task.taskType !== 'اقدام' && (
            <span className={`type-chip type-chip-${task.taskType === 'جلسه' ? 'blue' : task.taskType === 'مهلت قانونی' ? 'red' : 'neutral'}`}>
              {task.taskType}
            </span>
          )}
          {task.assignee && <span className="type-chip type-chip-gold">مسئول: {task.assignee}</span>}
          {task.priority === 'فوری' && <span className="priority-dot priority-urgent" title="اولویت فوری" />}
        </div>
        <span className="task-sub-case">
          {caseItem ? `${caseItem.clientName} — ${caseItem.title}` : 'پرونده نامشخص'}
          {task.isLegalDeadline && <em className="legal-mark">مهلت تأییدشده</em>}
        </span>
        {task.taskType === 'جلسه' && (
          <small className="task-detail-line">
            <Clock3 size={12} />
            {task.sessionKind || 'جلسه رسیدگی'} · ساعت {task.sessionTime ? toPersianDigits(task.sessionTime) : 'نامشخص'}
          </small>
        )}
        {task.statutoryBasis && <small className="task-detail-line">مبنا: {task.statutoryBasis}</small>}
        {remaining !== null && (
          <small className={`countdown-label ${remaining < 0 ? 'countdown-danger' : remaining === 0 ? 'countdown-warn' : ''}`}>
            {formatCountdown(task.dueDate)}
          </small>
        )}
      </div>

      <div className="task-row-meta">
        {task.dueDate ? (
          <span className="task-date">
            <CalendarClock size={14} /> {formatDate(task.dueDate)}
          </span>
        ) : (
          <span className="task-date muted">
            <CalendarClock size={14} /> بدون موعد
          </span>
        )}
        <StatusPill tone={tone}>{urgency}</StatusPill>
      </div>

      {onStatus && (
        <select
          className="task-status-select"
          value={task.status}
          onChange={(e) => onStatus(task, e.target.value)}
          aria-label="وضعیت اقدام"
        >
          {TASK_STATUSES.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      )}

      <div className="task-inline-actions">
        {onEdit && (
          <IconButton title="ویرایش اقدام" onClick={() => onEdit(task)}>
            <Pencil size={14} />
          </IconButton>
        )}
        {onDelete && (
          <IconButton title="حذف اقدام" danger onClick={() => onDelete(task)}>
            <Trash2 size={14} />
          </IconButton>
        )}
        {onOpenCase && caseItem && (
          <button type="button" className="text-icon open-case-inline" onClick={() => onOpenCase(caseItem.id)}>
            پرونده <ChevronLeft size={14} />
          </button>
        )}
      </div>
    </article>
  );
}
