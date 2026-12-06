import React, { useMemo, useState } from 'react';
import {
  CalendarDays, ChevronLeft, ChevronRight, Clock3, Plus, Wallet
} from 'lucide-react';
import {
  formatDatePretty, getJalaliMonthGrid, JALALI_MONTHS, todayISO,
  todayJalaliParts, toPersianDigits, WEEKDAYS_FULL
} from '../dateUtils';
import { money } from '../utils/helpers';
import { EmptyState, StatusPill } from '../components/UI';

export default function CalendarPage({
  tasks = [],
  transactions = [],
  cases = [],
  onOpenCase,
  onQuickAddTask
}) {
  const today = useMemo(() => todayJalaliParts(), []);
  const [viewYear, setViewYear] = useState(today.jy);
  const [viewMonth, setViewMonth] = useState(today.jm);
  const [selectedIso, setSelectedIso] = useState(todayISO());
  const [filterKind, setFilterKind] = useState('همه');

  const cells = useMemo(() => getJalaliMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const caseById = useMemo(() => new Map(cases.map((c) => [c.id, c])), [cases]);

  const calendarItems = useMemo(() => {
    const items = [];
    for (const t of tasks) {
      if (!t.dueDate || t.status === 'انجام‌شده') continue;
      const c = caseById.get(t.caseId);
      if (!c || c.deletedAt || c.archivedAt) continue;
      const kind = t.taskType === 'جلسه' ? 'جلسه' : t.taskType === 'مهلت قانونی' ? 'مهلت' : 'اقدام';
      items.push({
        id: `t-${t.id}`,
        date: t.dueDate,
        kind,
        title: t.title,
        time: t.sessionTime || '',
        subtitle: `${c.title} · ${c.clientName}`,
        caseId: c.id,
        extra: t.sessionKind || t.statutoryBasis || ''
      });
    }
    for (const c of cases) {
      if (c.deletedAt || c.archivedAt) continue;
      if (c.nextHearingDate && !items.some((x) => x.caseId === c.id && x.date === c.nextHearingDate && x.kind === 'جلسه')) {
        items.push({
          id: `hear-${c.id}`,
          date: c.nextHearingDate,
          kind: 'جلسه',
          title: 'جلسه رسیدگی (عدلیران)',
          time: c.nextHearingTime || '',
          subtitle: `${c.title} · ${c.clientName}`,
          caseId: c.id,
          extra: c.branch || ''
        });
      }
      if (c.nextSupervisionDate && !items.some((x) => x.caseId === c.id && x.date === c.nextSupervisionDate && x.kind === 'اقدام')) {
        items.push({
          id: `sup-${c.id}`,
          date: c.nextSupervisionDate,
          kind: 'اقدام',
          title: 'وقت نظارت پرونده (عدلیران)',
          time: '',
          subtitle: `${c.title} · ${c.clientName}`,
          caseId: c.id,
          extra: c.currentStatusNote || ''
        });
      }
    }
    for (const tx of transactions) {
      if (tx.type !== 'قسط توافقی / موعد پرداخت' || !tx.dueOn) continue;
      const c = caseById.get(tx.caseId);
      if (!c || c.deletedAt || c.archivedAt) continue;
      items.push({
        id: `tx-${tx.id}`,
        date: tx.dueOn,
        kind: 'قسط',
        title: `سررسید قسط: ${tx.title}`,
        time: '',
        subtitle: `${c.clientName} · ${money(tx.amount)}`,
        caseId: c.id,
        extra: tx.note || ''
      });
    }
    return items.filter((it) => filterKind === 'همه' || it.kind === filterKind);
  }, [tasks, transactions, caseById, filterKind]);

  const itemsByDate = useMemo(() => {
    const map = new Map();
    for (const item of calendarItems) {
      if (!map.has(item.date)) map.set(item.date, []);
      map.get(item.date).push(item);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
    }
    return map;
  }, [calendarItems]);

  const selectedDayItems = itemsByDate.get(selectedIso) || [];
  const currentTodayIso = todayISO();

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
  const goToday = () => {
    setViewYear(today.jy);
    setViewMonth(today.jm);
    setSelectedIso(todayISO());
  };

  const upcomingSessions = useMemo(
    () =>
      calendarItems
        .filter((i) => i.date >= currentTodayIso)
        .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''))
        .slice(0, 8),
    [calendarItems, currentTodayIso]
  );

  const badgeTone = (kind) => (kind === 'جلسه' ? 'blue' : kind === 'مهلت' ? 'red' : kind === 'قسط' ? 'green' : 'gold');

  return (
    <div className="page-content">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">JALALI LEGAL CALENDAR</p>
          <h2>تقویم جامع شمسی دفتر</h2>
          <p>جلسات رسیدگی، مهلت‌های قانونی، اقدامات و سررسید اقساط روی تقویم ماهانه.</p>
        </div>
        <div className="row-actions">
          <div className="view-switch">
            {['همه', 'جلسه', 'مهلت', 'اقدام', 'قسط'].map((k) => (
              <button key={k} type="button" className={filterKind === k ? 'active' : ''} onClick={() => setFilterKind(k)}>
                {k}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="button button-primary"
            onClick={() => onQuickAddTask?.('جلسه')}
            disabled={!cases.length}
          >
            <Plus size={16} /> ثبت جلسه جدید
          </button>
        </div>
      </section>

      <div className="calendar-layout">
        <section className="panel calendar-main">
          <div className="calendar-toolbar">
            <div className="cal-nav">
              <button type="button" className="icon-button" onClick={prevMonth} title="ماه قبل">
                <ChevronRight size={18} />
              </button>
              <h3>
                {JALALI_MONTHS[viewMonth - 1]} {toPersianDigits(viewYear)}
              </h3>
              <button type="button" className="icon-button" onClick={nextMonth} title="ماه بعد">
                <ChevronLeft size={18} />
              </button>
            </div>
            <div className="cal-legend">
              <span><i className="cal-dot dot-blue" /> جلسه رسیدگی</span>
              <span><i className="cal-dot dot-red" /> مهلت قانونی</span>
              <span><i className="cal-dot dot-gold" /> پیگیری / وقت نظارت</span>
              <span><i className="cal-dot dot-green" /> موعد مالی / قسط</span>
              <button type="button" className="button button-outline button-small" onClick={goToday}>
                امروز
              </button>
            </div>
          </div>

          <div className="cal-weekdays">
            {WEEKDAYS_FULL.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>

          <div className="cal-grid">
            {cells.map((cell, idx) => {
              if (!cell) return <div key={`e-${idx}`} className="cal-cell cal-cell-empty" />;
              const dayEvents = itemsByDate.get(cell.iso) || [];
              const isToday = cell.iso === currentTodayIso;
              const isSelected = cell.iso === selectedIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  className={`cal-cell ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''} ${cell.isFriday ? 'is-friday' : ''}`}
                  onClick={() => setSelectedIso(cell.iso)}
                >
                  <span className="cal-day-num">{toPersianDigits(cell.jd)}</span>
                  {dayEvents.length > 0 && (
                    <div className="cal-cell-events">
                      {dayEvents.slice(0, 2).map((ev) => (
                        <span key={ev.id} className={`cal-chip cal-chip-${badgeTone(ev.kind)}`}>
                          {ev.time ? `${toPersianDigits(ev.time)} ` : ''}
                          {ev.title}
                        </span>
                      ))}
                      {dayEvents.length > 2 && (
                        <small className="cal-more">+{toPersianDigits(dayEvents.length - 2)} مورد دیگر</small>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <aside className="calendar-side">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h3>برنامه {formatDatePretty(selectedIso)}</h3>
                <p>{toPersianDigits(selectedDayItems.length)} رویداد ثبت‌شده</p>
              </div>
            </div>
            {selectedDayItems.length ? (
              <div className="cal-day-list">
                {selectedDayItems.map((ev) => (
                  <article className="cal-agenda-card" key={ev.id}>
                    <div className="cal-agenda-top">
                      <StatusPill tone={badgeTone(ev.kind)}>{ev.kind}</StatusPill>
                      {ev.time && (
                        <span className="cal-time">
                          <Clock3 size={13} /> {toPersianDigits(ev.time)}
                        </span>
                      )}
                    </div>
                    <strong>{ev.title}</strong>
                    <p>{ev.subtitle}</p>
                    {ev.extra && <small>{ev.extra}</small>}
                    <button type="button" className="link-button" onClick={() => onOpenCase(ev.caseId)}>
                      ورود به پرونده <ChevronLeft size={14} />
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState icon={CalendarDays} title="روز آزاد" detail="برای این تاریخ جلسه، مهلت یا قسطی ثبت نشده است." />
            )}
          </section>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <h3>نزدیک‌ترین رویدادهای آتی</h3>
                <p>از امروز به بعد</p>
              </div>
            </div>
            {upcomingSessions.length ? (
              <div className="cal-upcoming-list">
                {upcomingSessions.map((ev) => (
                  <button type="button" key={ev.id} className="cal-mini-row" onClick={() => onOpenCase(ev.caseId)}>
                    <div>
                      <strong>{ev.title}</strong>
                      <small>{formatDatePretty(ev.date)}{ev.time ? ` · ساعت ${toPersianDigits(ev.time)}` : ''}</small>
                    </div>
                    <StatusPill tone={badgeTone(ev.kind)}>{ev.kind}</StatusPill>
                  </button>
                ))}
              </div>
            ) : (
              <p className="muted small-space">رویداد آتی ثبت نشده است.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
