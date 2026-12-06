import React, { useMemo, useState } from 'react';
import {
  Activity, BriefcaseBusiness, CalendarDays, CheckCircle2, ChevronLeft,
  CircleAlert, Clock3, FolderOpen, Plus, Wallet, Bell, FileText, Award, FileUp, Compass
} from 'lucide-react';
import { daysUntil, formatDate, todayLongPersian, toPersianDigits } from '../dateUtils';
import { CASE_PHASES, inferCasePhase } from '../utils/adliranParser';
import { detectStaleCases, financeTotals, money, moneyShort, taskUrgency } from '../utils/helpers';
import { EmptyState, StatCard, StatusPill } from '../components/UI';
import { DonutChart, FinanceOverviewBars, PhasePipelineChart } from '../components/Charts';
import TaskRow from '../components/TaskRow';

export default function DashboardPage({
  stats,
  overdueTasks,
  dueTodayTasks,
  upcomingTasks,
  cases,
  events = [],
  tasks = [],
  transactions = [],
  profile = {},
  onOpenCase,
  onNavigate,
  onCreateCase,
  onOpenAdliranImport,
  onSyncAdliranCase,
  onToggleTask,
  onQuickAddTask,
  archivedCount = 0
}) {
  const [staleThreshold, setStaleThreshold] = useState(45);
  const [showAllStale, setShowAllStale] = useState(false);
  const recentCases = useMemo(
    () => [...cases].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).slice(0, 6),
    [cases]
  );
  const urgent = useMemo(() => [...overdueTasks, ...dueTodayTasks].slice(0, 6), [overdueTasks, dueTodayTasks]);
  const staleCases = useMemo(
    () => detectStaleCases(cases, events, tasks, staleThreshold),
    [cases, events, tasks, staleThreshold]
  );

  const weekSessions = useMemo(
    () => upcomingTasks.filter((t) => t.taskType === 'جلسه' && t.dueDate && daysUntil(t.dueDate) >= 0 && daysUntil(t.dueDate) <= 7),
    [upcomingTasks]
  );

  const financialAgg = useMemo(() => {
    let totalContract = 0;
    let totalReceived = 0;
    let totalOutstanding = 0;
    let totalExpenses = 0;
    const overdueInstallments = [];

    for (const item of cases) {
      const f = financeTotals(item, transactions);
      totalContract += Number(item.totalFee) || 0;
      totalReceived += f.received;
      totalOutstanding += f.outstanding;
      totalExpenses += f.expenses;
      for (const inst of f.overdueInstallments) {
        overdueInstallments.push({ ...inst, caseTitle: item.title, clientName: item.clientName });
      }
    }
    return { totalContract, totalReceived, totalOutstanding, totalExpenses, overdueInstallments };
  }, [cases, transactions]);

  const categoryData = useMemo(() => {
    const map = new Map();
    for (const c of cases) {
      const cat = c.category || 'حقوقی';
      map.set(cat, (map.get(cat) || 0) + 1);
    }
    return [...map.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  }, [cases]);

  const phasePipelineData = useMemo(() => {
    const evMap = new Map();
    for (const e of events) {
      if (!evMap.has(e.caseId)) evMap.set(e.caseId, []);
      evMap.get(e.caseId).push(e);
    }
    const tkMap = new Map();
    for (const t of tasks) {
      if (!tkMap.has(t.caseId)) tkMap.set(t.caseId, []);
      tkMap.get(t.caseId).push(t);
    }
    const counts = new Map(CASE_PHASES.map((p) => [p.id, 0]));
    for (const c of cases) {
      const rawPh = inferCasePhase(c, evMap.get(c.id) || [], tkMap.get(c.id) || []);
      const ph = rawPh === 'indictment' ? 'prosecutor' : rawPh;
      counts.set(ph, (counts.get(ph) || 0) + 1);
    }
    return CASE_PHASES.map((p) => ({ ...p, count: counts.get(p.id) || 0 }));
  }, [cases, events, tasks]);

  const outcomeData = useMemo(() => {
    const counts = { 'برد': 0, 'صلح و سازش': 0, 'باخت': 0, 'در انتظار رأی': 0 };
    for (const c of cases) {
      const k = c.outcome || 'در انتظار رأی';
      counts[k] = (counts[k] || 0) + 1;
    }
    return [
      { label: 'برد', value: counts['برد'], color: '#2d7d5f' },
      { label: 'صلح و سازش', value: counts['صلح و سازش'], color: '#c49a4c' },
      { label: 'در انتظار رأی', value: counts['در انتظار رأی'], color: '#3b6ea5' },
      { label: 'باخت', value: counts['باخت'], color: '#be4b46' }
    ].filter((x) => x.value > 0);
  }, [cases]);

  const greetingName = profile.lawyerName ? `، ${profile.lawyerName}` : '';

  return (
    <div className="page-content">
      <section className="hero-banner">
        <div className="hero-copy">
          <p className="eyebrow">EXECUTIVE LEGAL WORKSPACE · {todayLongPersian()}</p>
          <h2>سلام{greetingName} — نمای کلان دفتر وکالت</h2>
          <p>پرونده جدید را دستی ثبت کن یا با آپلود PDF سامانه اطلاع‌رسانی عدلیران، کل پرونده و روند آن را یک‌جا بساز.</p>
        </div>
        <div className="hero-actions">
          <button type="button" className="button button-gold" onClick={onOpenAdliranImport}>
            <FileUp size={16} /> ورود خودکار از PDF عدلیران
          </button>
          <button type="button" className="button button-hero-ghost" onClick={onCreateCase}>
            <Plus size={15} /> پرونده جدید
          </button>
          <button type="button" className="button button-hero-ghost" onClick={() => onQuickAddTask?.()}>
            <Bell size={15} /> اقدام سریع
          </button>
          <button type="button" className="button button-hero-ghost" onClick={() => onNavigate('drafts')}>
            <FileText size={15} /> لایحه
          </button>
        </div>
      </section>

      <section className="stats-grid stats-grid-4">
        <StatCard
          icon={BriefcaseBusiness}
          label="پرونده‌های در جریان"
          value={toPersianDigits(stats.inProgress)}
          detail={`از ${toPersianDigits(stats.total)} پرونده فعال · ${toPersianDigits(archivedCount)} بایگانی`}
          tone="navy"
          onClick={() => onNavigate('cases')}
        />
        <StatCard
          icon={CircleAlert}
          label="مواعد فوری و عقب‌افتاده"
          value={toPersianDigits(overdueTasks.length + dueTodayTasks.length)}
          detail={`${toPersianDigits(overdueTasks.length)} عقب‌افتاده · ${toPersianDigits(dueTodayTasks.length)} سررسید امروز`}
          tone="red"
          onClick={() => onNavigate('actions')}
        />
        <StatCard
          icon={CalendarDays}
          label="جلسات ۷ روز آینده"
          value={toPersianDigits(weekSessions.length)}
          detail="جلسات رسیدگی زمان‌بندی‌شده"
          tone="blue"
          onClick={() => onNavigate('calendar')}
        />
        <StatCard
          icon={Wallet}
          label="مانده مطالبات موکلان"
          value={moneyShort(financialAgg.totalOutstanding)}
          detail={`وصولی کل: ${moneyShort(financialAgg.totalReceived)}`}
          tone="gold"
          onClick={() => onNavigate('finance')}
        />
      </section>

      {/* v1.2 Stale Case Radar (45+ days inactive without future hearing/supervision) */}
      <section className={`panel stale-radar-panel ${staleCases.length > 0 ? 'has-stale' : 'is-healthy'}`}>
        <div className="panel-heading">
          <div className="stale-radar-title-wrap">
            <span className={`stale-radar-ico ${staleCases.length > 0 ? 'is-alert' : 'is-ok'}`}>
              <Activity size={18} />
            </span>
            <div>
              <h3>
                رادار پرونده‌های راکد (بیش از {toPersianDigits(staleThreshold)} روز بدون رویداد)
              </h3>
              <p>
                پرونده‌های «در جریان» که هیچ رویداد جدیدی نداشته‌اند و وقت رسیدگی، نظارت یا اقدام آینده‌ای هم برایشان ثبت نشده است.
              </p>
            </div>
          </div>
          <div className="row-actions">
            <div className="view-switch" role="group" aria-label="آستانه راکد بودن">
              {[30, 45, 60].map((d) => (
                <button
                  key={d}
                  type="button"
                  className={staleThreshold === d ? 'active' : ''}
                  onClick={() => setStaleThreshold(d)}
                >
                  {toPersianDigits(d)} روز
                </button>
              ))}
            </div>
            <StatusPill tone={staleCases.length > 0 ? 'red' : 'green'} dot>
              {staleCases.length > 0
                ? `${toPersianDigits(staleCases.length)} پرونده راکد`
                : 'وضعیت پایدار'}
            </StatusPill>
          </div>
        </div>

        {staleCases.length > 0 ? (
          <>
            <div className="stale-radar-grid">
              {(showAllStale ? staleCases : staleCases.slice(0, 6)).map((entry) => {
                const c = entry.caseItem;
                return (
                  <article key={c.id} className="stale-case-card">
                    <div className="stale-card-top">
                      <span className="stale-days-badge">
                        <Clock3 size={12} /> {toPersianDigits(entry.inactiveDays)} روز بدون رویداد
                      </span>
                      <StatusPill tone="blue">{c.stage || 'بدوی'}</StatusPill>
                    </div>
                    <button type="button" className="stale-card-title" onClick={() => onOpenCase(c.id)}>
                      {c.title}
                    </button>
                    <div className="stale-card-meta">
                      <span>موکل: <b>{c.clientName}</b></span>
                      <span>{c.branch || 'مرجع رسیدگی ثبت نشده'}</span>
                    </div>
                    <div className="stale-last-ev">
                      آخرین رویداد ({formatDate(entry.lastEventIso)}): <span>{entry.lastEventTitle}</span>
                    </div>
                    <div className="stale-card-actions">
                      <button
                        type="button"
                        className="button button-outline button-small"
                        onClick={() => onSyncAdliranCase?.(c)}
                        title="بررسی وضعیت جدید با آپلود PDF عدلیران"
                      >
                        <FileUp size={13} /> آپدیت PDF
                      </button>
                      <button
                        type="button"
                        className="button button-ghost button-small"
                        onClick={() => onQuickAddTask?.(c.id)}
                      >
                        <Plus size={13} /> ثبت پیگیری
                      </button>
                      <button
                        type="button"
                        className="text-icon"
                        onClick={() => onOpenCase(c.id)}
                      >
                        ورود <ChevronLeft size={13} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            {staleCases.length > 6 && (
              <div className="stale-expand-row">
                <button
                  type="button"
                  className="link-button"
                  onClick={() => setShowAllStale((v) => !v)}
                >
                  {showAllStale
                    ? 'نمایش کمتر'
                    : `نمایش همه ${toPersianDigits(staleCases.length)} پرونده راکد`}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="stale-healthy-strip">
            <CheckCircle2 size={16} />
            <span>
              رادار سبز است: همه پرونده‌های در جریان دفتر ظرف {toPersianDigits(staleThreshold)} روز اخیر رویداد فعال یا وقت رسیدگی/نظارت آینده دارند.
            </span>
          </div>
        )}
      </section>

      {/* Office Graphical Pipeline Overview */}
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3><Compass size={15} className="inline-ico" /> نقشه موقعیت پرونده‌های فعال روی محور دادرسی</h3>
            <p>در یک نگاه ببین پرونده‌های دفتر در چه مرحله‌ای متوقف یا در حال رسیدگی هستند.</p>
          </div>
          <button type="button" className="link-button" onClick={() => onNavigate('analytics')}>
            آمار و چارت‌های کامل <ChevronLeft size={15} />
          </button>
        </div>
        <PhasePipelineChart phases={phasePipelineData} onSelectPhase={() => onNavigate('analytics')} />
      </section>

      <section className="dashboard-grid">
        <div className="panel panel-main">
          <div className="panel-heading">
            <div>
              <h3>اقدامات و مهلت‌های فوری</h3>
              <p>موارد عقب‌افتاده یا دارای سررسید امروز</p>
            </div>
            <button type="button" className="link-button" onClick={() => onNavigate('actions')}>
              مرکز اقدامات <ChevronLeft size={15} />
            </button>
          </div>
          {urgent.length ? (
            <div className="task-list compact-list">
              {urgent.map((task) => (
                <TaskRow key={task.id} task={task} cases={cases} onOpenCase={onOpenCase} onToggle={onToggleTask} compact />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={CheckCircle2}
              title="همه مواعد فوری کنترل شده‌اند"
              detail="هیچ اقدام عقب‌افتاده یا سررسید امروزی در صف باقی نمانده است."
            />
          )}
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>تفکیک موضوعی پرونده‌ها</h3>
              <p>پراکندگی پرونده‌های فعال دفتر</p>
            </div>
          </div>
          <DonutChart data={categoryData} centerValue={stats.total} centerLabel="پرونده فعال" />
        </div>
      </section>

      <section className="dashboard-grid dashboard-grid-equal">
        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>نمای تحلیلی مالی دفتر</h3>
              <p>تراز قراردادها، وصولی‌ها و هزینه‌های ثبت‌شده</p>
            </div>
            <button type="button" className="link-button" onClick={() => onNavigate('finance')}>
              کاردکس مالی <ChevronLeft size={15} />
            </button>
          </div>
          <FinanceOverviewBars
            totalContract={financialAgg.totalContract}
            totalReceived={financialAgg.totalReceived}
            totalOutstanding={financialAgg.totalOutstanding}
            totalExpenses={financialAgg.totalExpenses}
          />
          {financialAgg.overdueInstallments.length > 0 && (
            <div className="overdue-installment-banner">
              <CircleAlert size={16} />
              <span>
                {toPersianDigits(financialAgg.overdueInstallments.length)} قسط توافقی از سررسید گذشته است (
                {money(financialAgg.overdueInstallments.reduce((s, x) => s + (Number(x.amount) || 0), 0))})
              </span>
              <button type="button" className="link-button" onClick={() => onNavigate('finance')}>
                بررسی
              </button>
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>عملکرد و نتایج پرونده‌ها</h3>
              <p>نرخ موفقیت در پرونده‌های مختومه: {toPersianDigits(stats.wonRate)}٪</p>
            </div>
            <StatusPill tone="green">
              <Award size={12} /> {toPersianDigits(stats.wonRate)}٪ موفقیت
            </StatusPill>
          </div>
          <DonutChart data={outcomeData} centerValue={`${stats.wonRate}٪`} centerLabel="موفقیت" />
        </div>
      </section>

      <section className="dashboard-grid">
        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>آخرین پرونده‌های به‌روزشده</h3>
              <p>برای مدیریت اقدامات، محور گرافیکی و گردش کار روی پرونده کلیک کن.</p>
            </div>
            <button type="button" className="link-button" onClick={() => onNavigate('cases')}>
              همه پرونده‌ها <ChevronLeft size={15} />
            </button>
          </div>
          {recentCases.length ? (
            <div className="case-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>پرونده</th>
                    <th>موکل</th>
                    <th>مرحله</th>
                    <th>وضعیت</th>
                    <th> </th>
                  </tr>
                </thead>
                <tbody>
                  {recentCases.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <button type="button" className="table-title" onClick={() => onOpenCase(item.id)}>
                          {item.title}
                        </button>
                        <small>{item.branch || item.caseNumber || 'مرجع ثبت نشده'}</small>
                      </td>
                      <td>{item.clientName}</td>
                      <td><StatusPill tone="blue">{item.stage || 'بدوی'}</StatusPill></td>
                      <td>
                        <StatusPill tone={item.status === 'مختومه' ? 'green' : 'neutral'} dot>
                          {item.status}
                        </StatusPill>
                      </td>
                      <td>
                        <button type="button" className="text-icon" onClick={() => onOpenCase(item.id)}>
                          ورود <ChevronLeft size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={FolderOpen}
              title="هنوز پرونده‌ای ثبت نشده"
              detail="با آپلود یک PDF از سامانه عدلیران یا ثبت دستی، اولین پرونده را وارد کن."
              action={
                <div className="row-actions">
                  <button type="button" className="button button-primary" onClick={onOpenAdliranImport}>
                    <FileUp size={15} /> ورود از PDF عدلیران
                  </button>
                  <button type="button" className="button button-outline" onClick={onCreateCase}>
                    <Plus size={15} /> ثبت دستی
                  </button>
                </div>
              }
            />
          )}
        </div>

        <div className="panel next-actions-panel">
          <div className="panel-heading">
            <div>
              <h3>برنامه و مواعد پیش‌رو</h3>
              <p>نزدیک‌ترین جلسات و اقدامات تاریخ‌دار</p>
            </div>
            <button type="button" className="link-button" onClick={() => onNavigate('calendar')}>
              تقویم ماهانه <ChevronLeft size={15} />
            </button>
          </div>
          {upcomingTasks.filter((task) => task.dueDate).slice(0, 5).length ? (
            <div className="upcoming-stack">
              {upcomingTasks
                .filter((task) => task.dueDate)
                .slice(0, 5)
                .map((task) => {
                  const formatted = formatDate(task.dueDate);
                  const parts = formatted.split('/');
                  const c = cases.find((item) => item.id === task.caseId);
                  return (
                    <button
                      type="button"
                      className="upcoming-item upcoming-item-btn"
                      key={task.id}
                      onClick={() => c && onOpenCase(c.id)}
                    >
                      <div className="upcoming-date">
                        <strong>{parts[2] || '—'}</strong>
                        <small>{parts.slice(0, 2).join('/')}</small>
                      </div>
                      <div className="upcoming-body">
                        <strong>{task.title}</strong>
                        <span>
                          {c?.clientName || 'پرونده'} {task.sessionTime ? `· ساعت ${toPersianDigits(task.sessionTime)}` : ''}
                        </span>
                      </div>
                      <StatusPill tone={taskUrgency(task) === 'فوری' ? 'red' : taskUrgency(task) === 'نزدیک' ? 'gold' : 'neutral'}>
                        {taskUrgency(task)}
                      </StatusPill>
                    </button>
                  );
                })}
            </div>
          ) : (
            <EmptyState icon={CalendarDays} title="موعد آتی ثبت نشده" detail="اقدامات یا جلسات دارای تاریخ اینجا نمایش داده می‌شوند." />
          )}
        </div>
      </section>
    </div>
  );
}
