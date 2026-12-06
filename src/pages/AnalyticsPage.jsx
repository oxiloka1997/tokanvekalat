import React, { useMemo, useState } from 'react';
import {
  Activity, AlertCircle, Award, BarChart3, BriefcaseBusiness, Clock3, Compass, FileUp, Wallet
} from 'lucide-react';
import {
  daysUntil, isoToJalali, JALALI_MONTHS, todayJalaliParts, toPersianDigits
} from '../dateUtils';
import { CASE_STAGES } from '../legalSuggestions';
import { CASE_PHASES, inferCasePhase } from '../utils/adliranParser';
import { detectStaleCases, financeTotals, moneyShort } from '../utils/helpers';
import {
  CategoryFinanceChart, CourtWorkloadChart, DonutChart,
  MonthlyTrendChart, PhasePipelineChart, StageFunnelChart
} from '../components/Charts';
import { EmptyState, StatCard } from '../components/UI';

export default function AnalyticsPage({
  cases = [],
  tasks = [],
  events = [],
  transactions = [],
  onOpenCase,
  onOpenAdliranImport,
  onFilterByStage
}) {
  const [phaseFilter, setPhaseFilter] = useState('همه');

  const activeCases = useMemo(() => cases.filter((c) => !c.deletedAt && !c.archivedAt), [cases]);
  const staleCasesCount = useMemo(() => detectStaleCases(activeCases, events, tasks, 45).length, [activeCases, events, tasks]);

  // Compute phase for every active case
  const enrichedCases = useMemo(() => {
    const eventsByCase = new Map();
    for (const e of events) {
      if (!eventsByCase.has(e.caseId)) eventsByCase.set(e.caseId, []);
      eventsByCase.get(e.caseId).push(e);
    }
    const tasksByCase = new Map();
    for (const t of tasks) {
      if (!tasksByCase.has(t.caseId)) tasksByCase.set(t.caseId, []);
      tasksByCase.get(t.caseId).push(t);
    }
    return activeCases.map((c) => {
      const cEvents = (eventsByCase.get(c.id) || []).sort((a, b) => (b.occurredOn || '').localeCompare(a.occurredOn || ''));
      const cTasks = tasksByCase.get(c.id) || [];
      const rawPhase = inferCasePhase(c, cEvents, cTasks);
      const phase = rawPhase === 'indictment' ? 'prosecutor' : rawPhase;
      const startIso =
        c.registeredIso ||
        [...cEvents].reverse()[0]?.occurredOn ||
        c.createdAt?.slice(0, 10) ||
        '';
      const durationDays = startIso ? Math.max(0, -(daysUntil(startIso) ?? 0)) : 0;
      const expertHits = cEvents.filter((e) => /کارشناس/.test(`${e.type || ''} ${e.title || ''}`)).length;
      const scheduleHits = cEvents.filter((e) => /وقت نظارت|وقت رسیدگی/.test(`${e.type || ''} ${e.title || ''}`)).length;
      return { ...c, computedPhase: phase, durationDays, eventCount: cEvents.length, expertHits, scheduleHits };
    });
  }, [activeCases, events, tasks]);

  const kpis = useMemo(() => {
    const decided = activeCases.filter((c) => ['برد', 'باخت', 'صلح و سازش'].includes(c.outcome));
    const wins = decided.filter((c) => c.outcome !== 'باخت').length;
    const winRate = decided.length ? Math.round((wins / decided.length) * 100) : 0;

    const avgDuration = enrichedCases.length
      ? Math.round(enrichedCases.reduce((s, c) => s + c.durationDays, 0) / enrichedCases.length)
      : 0;

    let totalFee = 0;
    let totalRec = 0;
    for (const c of activeCases) {
      totalFee += Number(c.totalFee) || 0;
      totalRec += financeTotals(c, transactions).received;
    }
    const collectionRate = totalFee > 0 ? Math.round((totalRec / totalFee) * 100) : 0;

    const totalTasks = tasks.length;
    const doneTasks = tasks.filter((t) => t.status === 'انجام‌شده').length;
    const taskCompletion = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;

    return { winRate, avgDuration, collectionRate, taskCompletion, totalRec, totalFee };
  }, [activeCases, enrichedCases, transactions, tasks]);

  // 1. Operational Phase Pipeline counts
  const phaseData = useMemo(
    () =>
      CASE_PHASES.map((p) => ({
        ...p,
        count: enrichedCases.filter((c) => c.computedPhase === p.id).length
      })),
    [enrichedCases]
  );

  // 2. Stage Funnel
  const stageData = useMemo(
    () =>
      CASE_STAGES.map((st) => ({
        label: st,
        count: activeCases.filter((c) => (c.stage || 'بدوی') === st).length
      })),
    [activeCases]
  );

  // 3. Monthly Trend (Last 6 Jalali months)
  const monthlyData = useMemo(() => {
    const today = todayJalaliParts();
    const slots = [];
    let jy = today.jy;
    let jm = today.jm;
    for (let i = 0; i < 6; i += 1) {
      const key = `${jy}/${String(jm).padStart(2, '0')}`;
      slots.unshift({ key, label: JALALI_MONTHS[jm - 1], cases: 0, events: 0 });
      jm -= 1;
      if (jm < 1) {
        jm = 12;
        jy -= 1;
      }
    }
    const slotMap = new Map(slots.map((s) => [s.key, s]));
    for (const c of activeCases) {
      const iso = c.registeredIso || c.createdAt?.slice(0, 10);
      const j = iso ? isoToJalali(iso) : '';
      const k = j ? j.slice(0, 7) : '';
      if (slotMap.has(k)) slotMap.get(k).cases += 1;
    }
    for (const e of events) {
      const iso = e.occurredOn || e.createdAt?.slice(0, 10);
      const j = iso ? isoToJalali(iso) : '';
      const k = j ? j.slice(0, 7) : '';
      if (slotMap.has(k)) slotMap.get(k).events += 1;
    }
    return slots;
  }, [activeCases, events]);

  // 4. Category Financial Comparison
  const categoryFinance = useMemo(() => {
    const map = new Map();
    for (const c of activeCases) {
      const cat = c.category || 'حقوقی';
      if (!map.has(cat)) map.set(cat, { category: cat, contract: 0, received: 0, count: 0 });
      const row = map.get(cat);
      row.count += 1;
      row.contract += Number(c.totalFee) || 0;
      row.received += financeTotals(c, transactions).received;
    }
    return [...map.values()].sort((a, b) => b.contract - a.contract);
  }, [activeCases, transactions]);

  // 5. Court Workload
  const courtWorkload = useMemo(() => {
    const map = new Map();
    for (const c of activeCases) {
      const name = (c.branch || c.complexName || '').trim();
      if (!name) continue;
      map.set(name, (map.get(name) || 0) + 1);
    }
    return [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [activeCases]);

  // 6. Task Health Donut
  const taskHealthData = useMemo(() => {
    const done = tasks.filter((t) => t.status === 'انجام‌شده').length;
    const overdue = tasks.filter((t) => t.status !== 'انجام‌شده' && t.dueDate && daysUntil(t.dueDate) < 0).length;
    const inProgress = tasks.filter((t) => t.status === 'در حال انجام' && (!t.dueDate || daysUntil(t.dueDate) >= 0)).length;
    const pending = Math.max(0, tasks.length - done - overdue - inProgress);
    return [
      { label: 'انجام‌شده', value: done, color: '#2d7d5f' },
      { label: 'در حال انجام', value: inProgress, color: '#3b6ea5' },
      { label: 'در انتظار', value: pending, color: '#c49a4c' },
      { label: 'عقب‌افتاده', value: overdue, color: '#be4b46' }
    ].filter((x) => x.value > 0);
  }, [tasks]);

  // Filtered cases by clicked phase on pipeline
  const phaseCases = useMemo(() => {
    const base =
      phaseFilter === 'همه'
        ? enrichedCases
        : enrichedCases.filter((c) => c.computedPhase === phaseFilter);
    return [...base].sort((a, b) => b.durationDays - a.durationDays || b.eventCount - a.eventCount);
  }, [enrichedCases, phaseFilter]);

  return (
    <div className="page-content">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">JUDICIAL TELEMETRY & ANALYTICS</p>
          <h2>آمار، تحلیل و نقشه وضعیت پرونده‌ها</h2>
          <p>تحلیل گرافیکی موقعیت پرونده‌ها روی محور دادرسی، گلوگاه‌های کارشناسی، روند ماهانه و تراز مالی به تفکیک موضوع.</p>
        </div>
        <button type="button" className="button button-primary" onClick={onOpenAdliranImport}>
          <FileUp size={15} /> ورود پرونده از PDF عدلیران
        </button>
      </section>

      <section className="stats-grid stats-grid-4">
        <StatCard
          icon={Award}
          label="نرخ موفقیت پرونده‌ها"
          value={`${toPersianDigits(kpis.winRate)}٪`}
          detail="برد و صلح در پرونده‌های مختومه"
          tone="green"
        />
        <StatCard
          icon={Clock3}
          label="میانگین طول دادرسی"
          value={`${toPersianDigits(kpis.avgDuration)} روز`}
          detail={`بر اساس ${toPersianDigits(enrichedCases.length)} پرونده فعال`}
          tone="blue"
        />
        <StatCard
          icon={Wallet}
          label="نسبت وصولی قراردادها"
          value={`${toPersianDigits(kpis.collectionRate)}٪`}
          detail={`${moneyShort(kpis.totalRec)} از ${moneyShort(kpis.totalFee)}`}
          tone="gold"
        />
        <StatCard
          icon={Activity}
          label="شاخص انجام اقدامات"
          value={`${toPersianDigits(kpis.taskCompletion)}٪`}
          detail={`${toPersianDigits(events.length)} رویداد ثبت‌شده در ابر`}
          tone="navy"
        />
      </section>

      {/* Interactive Office-Wide Graphical Phase Axis */}
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3><Compass size={16} className="inline-ico" /> محور گرافیکی موقعیت پرونده‌های فعال دفتر</h3>
            <p>برای فیلتر کردن فهرست پرونده‌ها روی هر ایستگاه کلیک کن (کارشناسی، وقت نظارت، جلسه رسیدگی و…).</p>
          </div>
          {phaseFilter !== 'همه' && (
            <button type="button" className="button button-ghost button-small" onClick={() => setPhaseFilter('همه')}>
              نمایش همه ایستگاه‌ها
            </button>
          )}
        </div>
        <PhasePipelineChart phases={phaseData} activePhaseFilter={phaseFilter} onSelectPhase={setPhaseFilter} />

        {phaseCases.length > 0 && (
          <div className="bottleneck-list">
            <div className="bottleneck-head">
              <strong>
                {phaseFilter === 'همه'
                  ? 'پرونده‌های دارای بیشترین زمان دادرسی و رویداد'
                  : `پرونده‌های موجود در ایستگاه «${CASE_PHASES.find((p) => p.id === phaseFilter)?.label}»`}
              </strong>
              <small>{toPersianDigits(phaseCases.length)} پرونده</small>
            </div>
            <div className="bottleneck-grid">
              {phaseCases.slice(0, 6).map((c) => {
                const ph = CASE_PHASES.find((p) => p.id === c.computedPhase) || CASE_PHASES[0];
                return (
                  <button type="button" key={c.id} className="bottleneck-card" onClick={() => onOpenCase(c.id)}>
                    <div className="bottleneck-top">
                      <span className="phase-badge" style={{ background: `${ph.color}1e`, color: ph.color }}>
                        {ph.label}
                      </span>
                      <small>{toPersianDigits(c.durationDays)} روز</small>
                    </div>
                    <strong>{c.title}</strong>
                    <span className="bottleneck-sub">{c.clientName} · {c.branch || 'مرجع ثبت نشده'}</span>
                    <div className="bottleneck-meta">
                      <span>{toPersianDigits(c.eventCount)} رویداد</span>
                      {c.expertHits > 0 && <span>· {toPersianDigits(c.expertHits)} مورد کارشناسی</span>}
                      {c.scheduleHits > 0 && <span>· {toPersianDigits(c.scheduleHits)} وقت نظارت/رسیدگی</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <section className="dashboard-grid dashboard-grid-equal">
        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>روند ماهانه فعالیت و پرونده‌ها</h3>
              <p>۶ ماه اخیر شمسی (پرونده‌های جدید و رویدادهای ثبت‌شده)</p>
            </div>
          </div>
          <MonthlyTrendChart months={monthlyData} />
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>قیف مراحل دادرسی</h3>
              <p>توزیع پرونده‌ها از بدوی تا اجرا و مختومه (قابل کلیک)</p>
            </div>
          </div>
          <StageFunnelChart items={stageData} onSelectStage={onFilterByStage} />
        </div>
      </section>

      <section className="dashboard-grid dashboard-grid-equal">
        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>مقایسه مالی به تفکیک موضوع پرونده</h3>
              <p>جمع قرارداد در برابر وصولی واقعی هر دسته حقوقی</p>
            </div>
          </div>
          <CategoryFinanceChart rows={categoryFinance} />
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>تراکم پرونده‌ها بر اساس شعبه و مرجع</h3>
              <p>پرتکرارترین شعبه‌ها و مجتمع‌های قضایی دفتر</p>
            </div>
          </div>
          <CourtWorkloadChart items={courtWorkload} />
        </div>
      </section>

      <section className="dashboard-grid dashboard-grid-equal">
        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>سلامت اقدامات و مواعد</h3>
              <p>تفکیک وضعیت تمامی اقدامات ثبت‌شده در سامانه</p>
            </div>
          </div>
          <DonutChart data={taskHealthData} centerValue={tasks.length} centerLabel="کل اقدامات" />
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>تحلیل ریسک و گلوگاه‌ها</h3>
              <p>شاخص‌های هشداردهنده برای مدیریت زمان وکیل</p>
            </div>
          </div>
          {enrichedCases.length ? (
            <div className="risk-list">
              <div className="risk-row">
                <Activity size={16} style={{ color: '#be4b46' }} />
                <div>
                  <strong>پرونده‌های راکد (بالای ۴۵ روز بدون رویداد)</strong>
                  <small>{toPersianDigits(staleCasesCount)} پرونده در جریان بدون رویداد جدید و بدون وقت آینده</small>
                </div>
              </div>
              <div className="risk-row">
                <AlertCircle size={16} className="text-gold" />
                <div>
                  <strong>پرونده‌های در مرحله کارشناسی</strong>
                  <small>{toPersianDigits(enrichedCases.filter((c) => c.expertHits > 0).length)} پرونده فعال در انتظار نظریه یا تکمیل کارشناسی</small>
                </div>
              </div>
              <div className="risk-row">
                <Clock3 size={16} style={{ color: '#3b6ea5' }} />
                <div>
                  <strong>پرونده‌های با بیش از ۶ ماه طول دادرسی</strong>
                  <small>{toPersianDigits(enrichedCases.filter((c) => c.durationDays >= 180).length)} پرونده بالای ۱۸۰ روز در جریان</small>
                </div>
              </div>
              <div className="risk-row">
                <BriefcaseBusiness size={16} style={{ color: '#be4b46' }} />
                <div>
                  <strong>پرونده‌های بدون رویداد یا اقدام ثبت‌شده</strong>
                  <small>{toPersianDigits(enrichedCases.filter((c) => c.eventCount === 0).length)} پرونده نیاز به تکمیل گردش کار دارند</small>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState icon={BarChart3} title="پرونده‌ای برای تحلیل نیست" detail="با ثبت پرونده یا ورود فایل PDF عدلیران، نمودارها و تحلیل‌ها فعال می‌شوند." />
          )}
        </div>
      </section>
    </div>
  );
}
