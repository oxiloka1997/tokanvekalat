import React, { useMemo } from 'react';
import {
  AlertCircle, CalendarClock, Check, Compass, ShieldCheck
} from 'lucide-react';
import { daysUntil, formatDate, toPersianDigits } from '../dateUtils';
import {
  extractProceduralBadges, getCasePhases, inferCasePhase, isCriminalCategory
} from '../utils/adliranParser';
import { StatusPill } from './UI';

export default function CaseJourneyAxis({
  item,
  events = [],
  tasks = [],
  onPhaseChange,
  compact = false
}) {
  const track = useMemo(() => getCasePhases(item.category), [item.category]);
  const isCrim = isCriminalCategory(item.category);
  const activePhaseId = inferCasePhase(item, events, tasks);
  const activeIdx = Math.max(
    0,
    track.findIndex((p) => p.id === activePhaseId)
  );
  const activePhase = track[activeIdx] || track[0];

  const proceduralBadges = useMemo(
    () => extractProceduralBadges(item, events, tasks),
    [item, events, tasks]
  );

  const metrics = useMemo(() => {
    const startIso =
      item.registeredIso ||
      [...events]
        .filter((e) => e.occurredOn)
        .sort((a, b) => a.occurredOn.localeCompare(b.occurredOn))[0]?.occurredOn ||
      item.createdAt?.slice(0, 10) ||
      '';
    const durationDays = startIso ? Math.max(0, -(daysUntil(startIso) ?? 0)) : 0;

    let briefs = 0;
    let experts = 0;
    let orders = 0;
    let schedules = 0;
    let notices = 0;
    for (const e of events) {
      const t = `${e.type || ''} ${e.title || ''}`;
      if (/کارشناس/.test(t)) experts += 1;
      else if (/لایحه/.test(t)) briefs += 1;
      else if (/دستور قضایی|تأمین خواسته|تامین خواسته/.test(t)) orders += 1;
      else if (/وقت نظارت|وقت رسیدگی|جلسه/.test(t)) schedules += 1;
      else if (/ابلاغ/.test(t)) notices += 1;
    }
    const totalTyped = briefs + experts + orders + schedules + notices;
    return { durationDays, briefs, experts, orders, schedules, notices, totalTyped };
  }, [item, events]);

  const progressPct = Math.round(((activeIdx + 1) / track.length) * 100);

  return (
    <section className={`journey-card ${compact ? 'journey-compact' : ''}`}>
      <div className="journey-head">
        <div className="journey-head-title">
          <span className="journey-icon"><Compass size={16} /></span>
          <div>
            <h4>
              محور گرافیکی موقعیت پرونده
              <span className="journey-track-tag">{isCrim ? 'مسیر کیفری' : 'مسیر حقوقی / خانواده'}</span>
            </h4>
            <small>
              ایستگاه فعلی: <strong style={{ color: activePhase.color }}>{activePhase.label}</strong>
              {item.subRow ? ` · ردیف فرعی ${toPersianDigits(item.subRow)}` : ''}
              {metrics.durationDays > 0 ? ` · طول دادرسی: ${toPersianDigits(metrics.durationDays)} روز` : ''}
            </small>
          </div>
        </div>
        <div className="journey-progress-badge">
          <span>پیشرفت مسیر</span>
          <strong>{toPersianDigits(progressPct)}٪</strong>
        </div>
      </div>

      {/* Interactive 7-Node Dual-Track Graphical Axis */}
      <div className="journey-axis journey-axis-7" role="group" aria-label="محور گرافیکی مسیر پرونده">
        <div className="journey-track-line">
          <span
            className="journey-track-fill"
            style={{ width: `${(activeIdx / (track.length - 1)) * 100}%` }}
          />
        </div>
        {track.map((phase, idx) => {
          const isCurrent = idx === activeIdx;
          const isPassed = idx < activeIdx;
          return (
            <button
              key={phase.id}
              type="button"
              className={`journey-node ${isCurrent ? 'is-current' : ''} ${isPassed ? 'is-passed' : ''}`}
              onClick={() => onPhaseChange?.(item, phase.id)}
              title={`تنظیم موقعیت پرونده روی «${phase.label}»`}
            >
              <span
                className="journey-dot"
                style={isCurrent ? { background: phase.color, boxShadow: `0 0 0 5px ${phase.color}33` } : undefined}
              >
                {isPassed ? <Check size={12} /> : toPersianDigits(idx + 1)}
              </span>
              <span className="journey-label">{phase.short}</span>
            </button>
          );
        })}
      </div>

      {/* Active Procedural Badges (تأمین خواسته، کارشناسی، وقت رسیدگی/نظارت، رفع نقص) */}
      {proceduralBadges.length > 0 && (
        <div className="procedural-badges-row" aria-label="وضعیت‌های جانبی فعال پرونده">
          {proceduralBadges.map((b) => (
            <StatusPill key={b.id} tone={b.tone} dot>
              {b.label}
            </StatusPill>
          ))}
        </div>
      )}

      {/* Live Status Banner from Adliran */}
      {item.currentStatusNote && (
        <div className="journey-status-banner">
          <AlertCircle size={15} />
          <div className="journey-status-copy">
            <span>{item.currentStatusNote}</span>
            {!item.nextHearingDate && item.nextSupervisionDate && (
              <small>
                <CalendarClock size={12} /> وقت نظارت معتبر: <b>{formatDate(item.nextSupervisionDate)}</b>
              </small>
            )}
          </div>
        </div>
      )}

      {/* Per-Case Event Composition Ribbon */}
      {!compact && metrics.totalTyped > 0 && (
        <div className="journey-analytics-strip">
          <div className="journey-ribbon" title="ترکیب رویدادهای پرونده">
            {metrics.experts > 0 && (
              <span style={{ flex: metrics.experts, background: '#c49a4c' }} title={`کارشناسی: ${metrics.experts}`} />
            )}
            {metrics.briefs > 0 && (
              <span style={{ flex: metrics.briefs, background: '#2d7d5f' }} title={`لوایح: ${metrics.briefs}`} />
            )}
            {metrics.orders > 0 && (
              <span style={{ flex: metrics.orders, background: '#7a59b0' }} title={`دستورات و قرارها: ${metrics.orders}`} />
            )}
            {metrics.schedules > 0 && (
              <span style={{ flex: metrics.schedules, background: '#d07d34' }} title={`اوقات نظارت/رسیدگی: ${metrics.schedules}`} />
            )}
            {metrics.notices > 0 && (
              <span style={{ flex: metrics.notices, background: '#3b6ea5' }} title={`ابلاغیه‌ها: ${metrics.notices}`} />
            )}
          </div>
          <div className="journey-metrics-legend">
            <span><i style={{ background: '#c49a4c' }} /> کارشناسی: <b>{toPersianDigits(metrics.experts)}</b></span>
            <span><i style={{ background: '#2d7d5f' }} /> لوایح: <b>{toPersianDigits(metrics.briefs)}</b></span>
            <span><i style={{ background: '#7a59b0' }} /> قرارها و دستورات: <b>{toPersianDigits(metrics.orders)}</b></span>
            <span><i style={{ background: '#d07d34' }} /> اوقات: <b>{toPersianDigits(metrics.schedules)}</b></span>
            <span><i style={{ background: '#3b6ea5' }} /> ابلاغیه‌ها: <b>{toPersianDigits(metrics.notices)}</b></span>
          </div>
        </div>
      )}
    </section>
  );
}
