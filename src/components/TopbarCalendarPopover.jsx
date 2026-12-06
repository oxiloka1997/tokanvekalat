import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock3, Plus
} from 'lucide-react';
import {
  formatDatePretty, getJalaliMonthGrid, JALALI_MONTHS, todayISO,
  todayJalali, todayJalaliParts, toPersianDigits, WEEKDAYS_SHORT
} from '../dateUtils';
import { money } from '../utils/helpers';
import { StatusPill } from './UI';

// Priority order determines primary cell tint when multiple items fall on the same day
const KIND_PRIORITY = ['deadline', 'hearing', 'followup', 'finance'];

const KIND_META = {
  deadline: { label: 'آخرین مهلت قانونی / اعتراض', short: 'مهلت', color: '#dc2626', tone: 'red' },
  hearing: { label: 'جلسه رسیدگی', short: 'جلسه', color: '#2563eb', tone: 'blue' },
  followup: { label: 'پیگیری شعبه / وقت نظارت', short: 'پیگیری', color: '#d97706', tone: 'gold' },
  finance: { label: 'موعد مالی / قسط', short: 'مالی', color: '#059669', tone: 'green' }
};

export default function TopbarCalendarPopover({
  tasks = [],
  transactions = [],
  cases = [],
  onOpenCase,
  onOpenFullCalendar,
  onQuickAddTask
}) {
  const [open, setOpen] = useState(false);
  const [legendFilter, setLegendFilter] = useState('all');
  const todayParts = useMemo(() => todayJalaliParts(), []);
  const [viewYear, setViewYear] = useState(todayParts.jy);
  const [viewMonth, setViewMonth] = useState(todayParts.jm);
  const [selectedIso, setSelectedIso] = useState(todayISO());
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const caseById = useMemo(() => new Map(cases.map((c) => [c.id, c])), [cases]);
  const cells = useMemo(() => getJalaliMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const itemsByDate = useMemo(() => {
    const map = new Map();
    const pushItem = (iso, item) => {
      if (!iso) return;
      if (legendFilter !== 'all' && item.kind !== legendFilter) return;
      if (!map.has(iso)) map.set(iso, []);
      map.get(iso).push(item);
    };

    for (const t of tasks) {
      if (!t.dueDate || t.status === 'انجام‌شده') continue;
      const c = caseById.get(t.caseId);
      if (!c || c.deletedAt || c.archivedAt) continue;
      let kind = 'followup';
      if (t.taskType === 'جلسه') kind = 'hearing';
      else if (t.taskType === 'مهلت قانونی' || t.isLegalDeadline) kind = 'deadline';
      pushItem(t.dueDate, {
        id: `t-${t.id}`,
        kind,
        title: t.title,
        subtitle: `${c.title} · ${c.clientName}`,
        time: t.sessionTime || '',
        caseId: c.id
      });
    }

    for (const c of cases) {
      if (c.deletedAt || c.archivedAt) continue;
      if (c.nextHearingDate) {
        const dup = (map.get(c.nextHearingDate) || []).some((x) => x.caseId === c.id && x.kind === 'hearing');
        if (!dup) {
          pushItem(c.nextHearingDate, {
            id: `hear-${c.id}`,
            kind: 'hearing',
            title: 'جلسه رسیدگی پرونده (عدلیران)',
            subtitle: `${c.title} · ${c.clientName}`,
            time: c.nextHearingTime || '',
            caseId: c.id
          });
        }
      }
      if (c.nextSupervisionDate) {
        const dup = (map.get(c.nextSupervisionDate) || []).some((x) => x.caseId === c.id && x.kind === 'followup');
        if (!dup) {
          pushItem(c.nextSupervisionDate, {
            id: `sup-${c.id}`,
            kind: 'followup',
            title: 'وقت نظارت پرونده (عدلیران)',
            subtitle: `${c.title} · ${c.clientName}`,
            time: '',
            caseId: c.id
          });
        }
      }
    }

    for (const tx of transactions) {
      if (tx.type !== 'قسط توافقی / موعد پرداخت' || !tx.dueOn) continue;
      const c = caseById.get(tx.caseId);
      if (!c || c.deletedAt || c.archivedAt) continue;
      pushItem(tx.dueOn, {
        id: `tx-${tx.id}`,
        kind: 'finance',
        title: `سررسید قسط: ${tx.title}`,
        subtitle: `${c.clientName} · ${money(tx.amount)}`,
        time: '',
        caseId: c.id
      });
    }

    for (const list of map.values()) {
      list.sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
    }
    return map;
  }, [tasks, transactions, cases, caseById, legendFilter]);

  const currentTodayIso = todayISO();
  const todayCount = (itemsByDate.get(currentTodayIso) || []).length;
  const selectedDayItems = itemsByDate.get(selectedIso) || [];

  const prevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };
  const nextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };
  const jumpToday = () => {
    setViewYear(todayParts.jy);
    setViewMonth(todayParts.jm);
    setSelectedIso(todayISO());
  };

  return (
    <div className="topbar-cal-wrap" ref={containerRef}>
      <button
        type="button"
        className={`today-chip today-chip-btn ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        title="باز کردن تقویم سریع و رویدادهای روزانه"
      >
        <CalendarDays size={15} />
        <span>{toPersianDigits(todayJalali())}</span>
        {todayCount > 0 && <span className="today-badge">{toPersianDigits(todayCount)}</span>}
        <ChevronDown size={13} className="today-chevron" />
      </button>

      {open && (
        <section className="topbar-cal-popover" role="dialog" aria-label="تقویم سریع دفتر">
          <div className="tcal-header">
            <div className="tcal-nav">
              <button type="button" className="icon-button" onClick={prevMonth} title="ماه قبل">
                <ChevronRight size={16} />
              </button>
              <strong>
                {JALALI_MONTHS[viewMonth - 1]} {toPersianDigits(viewYear)}
              </strong>
              <button type="button" className="icon-button" onClick={nextMonth} title="ماه بعد">
                <ChevronLeft size={16} />
              </button>
            </div>
            <div className="tcal-head-actions">
              <button type="button" className="jalali-quick" onClick={jumpToday}>
                امروز
              </button>
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  setOpen(false);
                  onOpenFullCalendar?.();
                }}
              >
                تقویم کامل
              </button>
            </div>
          </div>

          <div className="tcal-weekdays">
            {WEEKDAYS_SHORT.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div className="tcal-grid">
            {cells.map((cell, idx) => {
              if (!cell) return <span key={`e-${idx}`} className="tcal-empty" />;
              const dayItems = itemsByDate.get(cell.iso) || [];
              const uniqueKinds = KIND_PRIORITY.filter((k) => dayItems.some((i) => i.kind === k));
              const primaryKind = uniqueKinds[0] || '';
              const isToday = cell.iso === currentTodayIso;
              const isSelected = cell.iso === selectedIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  className={[
                    'tcal-day',
                    primaryKind ? `tcal-kind-${primaryKind}` : '',
                    isToday ? 'is-today' : '',
                    isSelected ? 'is-selected' : '',
                    cell.isFriday ? 'is-friday' : '',
                    dayItems.length ? 'has-items' : ''
                  ].filter(Boolean).join(' ')}
                  onClick={() => setSelectedIso(cell.iso)}
                  title={dayItems.length ? `${toPersianDigits(dayItems.length)} مورد ثبت‌شده` : undefined}
                >
                  <span className="tcal-num">{toPersianDigits(cell.jd)}</span>
                  {dayItems.length > 1 && (
                    <span className="tcal-count-corner">{toPersianDigits(dayItems.length)}</span>
                  )}
                  {uniqueKinds.length > 0 && (
                    <span className="tcal-bars" aria-hidden="true">
                      {uniqueKinds.map((k) => (
                        <i key={k} style={{ background: KIND_META[k].color }} />
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Day Agenda */}
          <div className="tcal-agenda">
            <div className="tcal-agenda-head">
              <strong>رویدادهای {formatDatePretty(selectedIso)}</strong>
              <button
                type="button"
                className="text-icon"
                onClick={() => {
                  setOpen(false);
                  onQuickAddTask?.();
                }}
              >
                <Plus size={13} /> افزودن اقدام
              </button>
            </div>
            {selectedDayItems.length ? (
              <div className="tcal-agenda-list">
                {selectedDayItems.map((item) => {
                  const meta = KIND_META[item.kind] || KIND_META.followup;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      className={`tcal-agenda-row tcal-agenda-${item.kind}`}
                      style={{ borderRightColor: meta.color }}
                      onClick={() => {
                        setOpen(false);
                        onOpenCase?.(item.caseId);
                      }}
                    >
                      <div className="tcal-agenda-copy">
                        <strong>{item.title}</strong>
                        <small>{item.subtitle}</small>
                      </div>
                      <div className="tcal-agenda-meta">
                        {item.time && (
                          <span className="tcal-time">
                            <Clock3 size={11} /> {toPersianDigits(item.time)}
                          </span>
                        )}
                        <StatusPill tone={meta.tone}>{meta.short}</StatusPill>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="tcal-empty-day">در این روز جلسه، مهلت یا پیگیری ثبت نشده است.</p>
            )}
          </div>

          {/* High-Visibility Interactive Color Legend */}
          <div className="tcal-legend">
            {KIND_PRIORITY.map((key) => {
              const meta = KIND_META[key];
              const active = legendFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  className={`tcal-legend-pill tcal-lp-${key} ${active ? 'is-active' : ''}`}
                  onClick={() => setLegendFilter((curr) => (curr === key ? 'all' : key))}
                  title="برای فیلتر کردن این نوع رویداد کلیک کن"
                >
                  <i style={{ background: meta.color }} />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
