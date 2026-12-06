import React, { useMemo, useState } from 'react';
import {
  Archive, ArrowLeft, Check, CheckSquare, ClipboardList, FilePlus2, FileSignature, FileText,
  GitBranch, History, Link2, Pencil, Plus, Square, Trash2, Trophy, Unlink, Wallet, X, Sparkles, Copy, FileUp
} from 'lucide-react';
import { formatDate, toPersianDigits } from '../dateUtils';
import { CASE_STAGES, DEFAULT_CHECKLIST_TEMPLATES } from '../legalSuggestions';
import { financeTotals, getRelatedCaseChain, money, splitPartyNames, TRANSACTION_TYPES } from '../utils/helpers';
import { EmptyState, IconButton, StatusPill } from './UI';
import CaseJourneyAxis from './CaseJourneyAxis';
import TaskRow from './TaskRow';

export default function CaseDetail({
  item,
  allCases = [],
  tasks,
  events,
  transactions = [],
  suggestionEvent,
  onOpenCase,
  onOpenLinkModal,
  onUnlinkCase,
  onOpenWonWorkflow,
  onAddEvent,
  onAddTask,
  onEditTask,
  onDeleteTask,
  onAddSuggested,
  onCloseSuggestion,
  onToggleTask,
  onEdit,
  onArchive,
  onTrash,
  onStatus,
  onStageChange,
  onPhaseChange,
  onUpdateChecklist,
  onQuickTransaction,
  onOpenContractModal,
  onSettleInstallment,
  onDeleteTransaction,
  onCreateDraftForCase,
  onSyncAdliranForCase,
  onCopyText
}) {
  const [tab, setTab] = useState('overview');
  const [newCheckText, setNewCheckText] = useState('');
  const [showAllOpponents, setShowAllOpponents] = useState(false);
  const clientList = splitPartyNames(item.clients?.length ? item.clients : item.clientName);
  const opponentList = splitPartyNames(item.opponents?.length ? item.opponents : item.opponentName);

  const openTasks = tasks.filter((t) => t.status !== 'انجام‌شده');
  const fin = financeTotals(item, transactions);
  const chain = useMemo(() => getRelatedCaseChain(item, allCases), [item, allCases]);
  const showWonActionBanner =
    item.status === 'مختومه' &&
    item.outcome === 'برد' &&
    (!item.executionRequestedAt || (fin.successFeeInfo.hasSuccessFee && !fin.isSuccessFeeConverted));
  const caseTx = transactions
    .filter((tx) => tx.caseId === item.id)
    .sort((a, b) => (b.occurredOn || '').localeCompare(a.occurredOn || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));

  const checklist = Array.isArray(item.checklist) ? item.checklist : [];
  const doneCheckCount = checklist.filter((c) => c.done).length;
  const currentStageIndex = Math.max(0, CASE_STAGES.indexOf(item.stage || 'بدوی'));

  const timelineItems = [
    ...events.map((event) => ({
      id: `event-${event.id}`,
      kind: event.type || 'رویداد',
      title: event.title,
      date: event.occurredOn || event.createdAt?.slice(0, 10),
      sortAt: `${event.occurredOn || ''}#${String(event.seq ?? 0).padStart(4, '0')}#${event.createdAt || ''}`,
      description: event.description || ''
    })),
    ...tasks.map((task) => ({
      id: `task-${task.id}`,
      kind: task.taskType === 'جلسه' ? 'ثبت جلسه' : task.taskType === 'مهلت قانونی' ? 'ثبت مهلت' : 'ثبت اقدام',
      title: task.title,
      date: task.createdAt?.slice(0, 10),
      sortAt: `${task.createdAt?.slice(0, 10) || ''}#9999#${task.createdAt || ''}`,
      description: task.dueDate
        ? `موعد: ${formatDate(task.dueDate)}${task.isLegalDeadline && task.deadlineVerified ? ' · مهلت تأییدشده توسط وکیل' : ''}`
        : 'بدون موعد ثبت‌شده'
    })),
    ...tasks
      .filter((task) => task.completedAt && !events.some((event) => event.taskId === task.id && event.type === 'اتمام اقدام'))
      .map((task) => ({
        id: `done-${task.id}`,
        kind: 'اتمام اقدام',
        title: task.title,
        date: task.completedAt.slice(0, 10),
        sortAt: `${task.completedAt.slice(0, 10)}#9999#${task.completedAt}`,
        description: 'وضعیت اقدام به انجام‌شده تغییر یافته است.'
      })),
    ...caseTx.map((tx) => ({
      id: `tx-${tx.id}`,
      kind: tx.type,
      title: `${tx.title} (${money(tx.amount)})`,
      date: tx.occurredOn || tx.createdAt?.slice(0, 10),
      sortAt: `${tx.occurredOn || ''}#5000#${tx.createdAt || ''}`,
      description: tx.note || ''
    }))
  ].sort((a, b) => (b.sortAt || '').localeCompare(a.sortAt || ''));

  const addChecklistItem = (text) => {
    const clean = text.trim();
    if (!clean) return;
    const next = [...checklist, { id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text: clean, done: false }];
    onUpdateChecklist?.(item, next);
    setNewCheckText('');
  };

  const toggleChecklistItem = (id) => {
    const next = checklist.map((c) => (c.id === id ? { ...c, done: !c.done } : c));
    onUpdateChecklist?.(item, next);
  };

  const removeChecklistItem = (id) => {
    const next = checklist.filter((c) => c.id !== id);
    onUpdateChecklist?.(item, next);
  };

  const loadStandardChecklist = () => {
    const existing = new Set(checklist.map((c) => c.text));
    const additions = DEFAULT_CHECKLIST_TEMPLATES.filter((t) => !existing.has(t)).map((text, idx) => ({
      id: `chk-std-${Date.now()}-${idx}`,
      text,
      done: false
    }));
    if (additions.length) onUpdateChecklist?.(item, [...checklist, ...additions]);
  };

  return (
    <div className="case-detail">
      {/* Graphical Judicial Journey Axis */}
      <CaseJourneyAxis item={item} events={events} tasks={tasks} onPhaseChange={onPhaseChange} />

      {/* v1.2 Closed-Won Quick Action Strip */}
      {showWonActionBanner && (
        <div className="won-workflow-strip">
          <div className="won-strip-copy">
            <Trophy size={17} />
            <div>
              <strong>این پرونده با برد مختومه شده است</strong>
              <small>می‌توانی با یک کلیک اقدام «صدور اجرائیه» ثبت کنی یا «حق‌الوکاله شرط نتیجه» را به مطالبه در کاردکس تبدیل نمایی.</small>
            </div>
          </div>
          <button type="button" className="button button-gold button-small" onClick={() => onOpenWonWorkflow?.(item)}>
            <Sparkles size={14} /> اقدامات پس از برد
          </button>
        </div>
      )}

      {/* v1.2 Related Cases Chain (بدوی ← تجدیدنظر ← اجرا / نیابت / طاری) */}
      <section className={`related-chain-card ${chain.linkedOnly.length > 0 ? 'has-links' : ''}`}>
        <div className="related-chain-head">
          <div className="related-chain-title">
            <GitBranch size={15} />
            <strong>زنجیره پرونده‌های مرتبط (بدوی ← تجدیدنظر ← اجرا)</strong>
            {chain.linkedOnly.length > 0 && (
              <StatusPill tone="blue">{toPersianDigits(chain.fullChain.length)} پرونده در زنجیره</StatusPill>
            )}
            {chain.autoCount > 0 && (
              <StatusPill tone="gold">شناسه ۱۶ رقمی مشترک</StatusPill>
            )}
          </div>
          <button
            type="button"
            className="button button-outline button-small"
            onClick={() => onOpenLinkModal?.(item)}
          >
            <Link2 size={13} /> اتصال پرونده مرتبط
          </button>
        </div>

        {chain.linkedOnly.length > 0 ? (
          <div className="related-chain-nodes">
            {chain.fullChain.map((node, idx) => (
              <React.Fragment key={node.caseItem.id}>
                {idx > 0 && <ArrowLeft size={15} className="chain-arrow" />}
                <div className={`chain-node-pill ${node.isCurrent ? 'is-current' : ''}`}>
                  <button
                    type="button"
                    className="chain-node-btn"
                    onClick={() => !node.isCurrent && onOpenCase?.(node.caseItem.id)}
                    disabled={node.isCurrent}
                    title={node.isCurrent ? 'پرونده فعلی' : `باز کردن پرونده «${node.caseItem.title}»`}
                  >
                    <div className="chain-node-top">
                      <StatusPill tone={node.isCurrent ? 'gold' : 'blue'}>{node.caseItem.stage || 'بدوی'}</StatusPill>
                      {node.caseItem.subRow && (
                        <span className="chain-subrow">ردیف {toPersianDigits(node.caseItem.subRow)}</span>
                      )}
                      {node.autoLinked && !node.isCurrent && (
                        <span className="chain-auto-tag">کلاسه مشترک</span>
                      )}
                    </div>
                    <strong>{node.caseItem.title}</strong>
                    <small>
                      {node.isCurrent ? 'پرونده فعلی' : node.relation}
                      {node.caseItem.branch ? ` · ${node.caseItem.branch}` : ''}
                    </small>
                  </button>
                  {!node.isCurrent && node.manualLinked && (
                    <button
                      type="button"
                      className="chain-unlink-btn"
                      title="قطع اتصال دستی این پرونده"
                      onClick={() => onUnlinkCase?.(item, node.caseItem.id)}
                    >
                      <Unlink size={12} />
                    </button>
                  )}
                </div>
              </React.Fragment>
            ))}
          </div>
        ) : (
          <small className="muted">
            پرونده‌های دارای شناسه ۱۶ رقمی یکسان (با ردیف فرعی جدید) خودکار اینجا نمایش داده می‌شوند؛ همچنین می‌توانی پرونده اجرا یا دعوای طاری را دستی وصل کنی.
          </small>
        )}
      </section>

      {/* Legal Stage Stepper */}
      <div className="stage-stepper" role="group" aria-label="مرحله دادرسی">
        {CASE_STAGES.map((st, idx) => {
          const isCurrent = (item.stage || 'بدوی') === st;
          const isPassed = idx < currentStageIndex;
          return (
            <button
              key={st}
              type="button"
              className={`stage-step ${isCurrent ? 'is-current' : ''} ${isPassed ? 'is-passed' : ''}`}
              onClick={() => onStageChange?.(item, st)}
              title={`تغییر مرحله پرونده به ${st}`}
            >
              <span className="stage-dot">{isPassed ? <Check size={11} /> : toPersianDigits(idx + 1)}</span>
              <span className="stage-label">{st}</span>
            </button>
          );
        })}
      </div>

      <div className="case-detail-summary">
        <div className="detail-top-bar">
          <div className="detail-main-meta">
            <StatusPill tone="blue">{item.category}</StatusPill>
            <StatusPill tone={item.status === 'مختومه' ? 'green' : 'neutral'} dot>
              {item.status}
            </StatusPill>
            <StatusPill tone={item.outcome === 'برد' ? 'green' : item.outcome === 'باخت' ? 'red' : 'gold'}>
              {item.outcome}
            </StatusPill>
            {(item.uniqueCaseNumber || item.caseNumber) && (
              <button
                type="button"
                className="copy-chip"
                onClick={() => onCopyText?.(item.uniqueCaseNumber || item.caseNumber, 'شماره پرونده کپی شد.')}
                title="کپی شماره/شناسه پرونده"
              >
                <Copy size={12} />
                <span dir="ltr">{item.uniqueCaseNumber || item.caseNumber}</span>
              </button>
            )}
          </div>
          <div className="detail-toolbar">
            <button
              type="button"
              className="button button-outline button-small"
              onClick={() => onSyncAdliranForCase?.(item)}
              title="به‌روزرسانی خودکار رویدادهای این پرونده از PDF جدید عدلیران"
            >
              <FileUp size={14} /> همگام‌سازی PDF عدلیران
            </button>
            <button type="button" className="button button-primary button-small" onClick={() => onCreateDraftForCase?.(item.id)}>
              <FileText size={14} /> نگارش لایحه
            </button>
            <button type="button" className="button button-outline button-small" onClick={onEdit}>
              <Pencil size={14} /> ویرایش
            </button>
            <button type="button" className="button button-ghost button-small" onClick={onArchive}>
              <Archive size={14} /> {item.archivedAt ? 'بازگردانی' : 'بایگانی'}
            </button>
            <button type="button" className="button button-ghost button-small danger-text" onClick={onTrash}>
              <Trash2 size={14} /> حذف
            </button>
          </div>
        </div>

        <div className="detail-info-grid">
          <div>
            <small>موکل / موکلین ({toPersianDigits(clientList.length || 1)} نفر) · سمت</small>
            <strong>{clientList.join('، ') || item.clientName} · {item.clientRole || 'سمت ثبت نشده'}</strong>
          </div>
          <div>
            <small>
              طرف مقابل {opponentList.length > 1 ? `(${toPersianDigits(opponentList.length)} نفر)` : ''}
              {item.opposingCounsel ? ` · وکیل مقابل: ${item.opposingCounsel}` : ''}
            </small>
            {opponentList.length > 2 ? (
              <div className="party-chips-compact">
                {(showAllOpponents ? opponentList : opponentList.slice(0, 2)).map((op) => (
                  <span key={op} className="party-mini-tag">{op}</span>
                ))}
                <button
                  type="button"
                  className="link-button"
                  onClick={() => setShowAllOpponents((v) => !v)}
                >
                  {showAllOpponents ? 'نمایش کمتر' : `+${toPersianDigits(opponentList.length - 2)} نفر دیگر`}
                </button>
              </div>
            ) : (
              <strong>{opponentList.join('، ') || 'ثبت نشده'}</strong>
            )}
          </div>
          <div>
            <small>مرجع و شعبه</small>
            <strong>{item.branch || 'ثبت نشده'}</strong>
          </div>
          <div>
            <small>بایگانی / ردیف فرعی</small>
            <strong>
              {item.archiveNumber || '—'} {item.subRow ? `· ردیف فرعی ${toPersianDigits(item.subRow)}` : ''}
            </strong>
          </div>
          <div>
            <small>مجتمع و قاضی</small>
            <strong>
              {item.complexName || '—'} {item.judgeName ? `· ${item.judgeName}` : ''}
            </strong>
          </div>
          <div>
            <small>وضعیت مالی قرارداد {item.coCounselName ? `· همکار: ${item.coCounselName}` : ''}</small>
            {fin.hasContract ? (
              <strong>
                {money(fin.received)} از {money(fin.totalContract)} ({toPersianDigits(fin.percentPaid)}٪)
              </strong>
            ) : (
              <button type="button" className="link-button" onClick={() => onOpenContractModal?.(item)}>
                <FileSignature size={13} /> ثبت قرارداد حق‌الوکاله
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="detail-tabs">
        <button type="button" className={tab === 'overview' ? 'selected' : ''} onClick={() => setTab('overview')}>
          اقدامات و رویدادها ({toPersianDigits(openTasks.length)})
        </button>
        <button type="button" className={tab === 'timeline' ? 'selected' : ''} onClick={() => setTab('timeline')}>
          گردش کار یکپارچه ({toPersianDigits(timelineItems.length)})
        </button>
        <button type="button" className={tab === 'finance' ? 'selected' : ''} onClick={() => setTab('finance')}>
          کاردکس مالی ({toPersianDigits(caseTx.length)})
        </button>
        <button type="button" className={tab === 'checklist' ? 'selected' : ''} onClick={() => setTab('checklist')}>
          چک‌لیست مدارک ({toPersianDigits(doneCheckCount)}/{toPersianDigits(checklist.length)})
        </button>
        <button type="button" className={tab === 'notes' ? 'selected' : ''} onClick={() => setTab('notes')}>
          شناسنامه و یادداشت
        </button>
      </div>

      {tab === 'overview' && (
        <div className="detail-workspace">
          <div className="detail-section-heading">
            <div>
              <h3>اقدامات، جلسات و مواعد پرونده</h3>
              <p>{toPersianDigits(openTasks.length)} اقدام باز از {toPersianDigits(tasks.length)} مورد ثبت‌شده</p>
            </div>
            <button type="button" className="button button-primary button-small" onClick={() => onAddTask(item.id)}>
              <Plus size={15} /> اقدام / جلسه جدید
            </button>
          </div>
          {tasks.length ? (
            <div className="task-list">
              {tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  cases={[item]}
                  onToggle={onToggleTask}
                  onStatus={onStatus}
                  onEdit={onEditTask}
                  onDelete={onDeleteTask}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="اقدامی برای این پرونده ثبت نشده"
              detail="جلسات رسیدگی، مهلت‌های اعتراض و پیگیری‌های اداری را در این بخش ثبت کن."
              action={
                <button type="button" className="button button-outline" onClick={() => onAddTask(item.id)}>
                  <Plus size={15} /> ثبت اولین اقدام
                </button>
              }
            />
          )}

          <div className="detail-section-heading event-heading">
            <div>
              <h3>رویدادها و روند کار پرونده ({toPersianDigits(events.length)})</h3>
              <p>ابلاغیه‌ها، قرارهای کارشناسی، لوایح و دستورات قضایی ثبت‌شده</p>
            </div>
            <div className="row-actions">
              <button type="button" className="button button-ghost button-small" onClick={() => onSyncAdliranForCase?.(item)}>
                <FileUp size={14} /> ورود از PDF عدلیران
              </button>
              <button type="button" className="button button-outline button-small" onClick={onAddEvent}>
                <FilePlus2 size={15} /> ثبت رویداد دستی
              </button>
            </div>
          </div>

          {suggestionEvent && (
            <div className="suggestion-card">
              <div className="suggestion-head">
                <div>
                  <StatusPill tone="gold">چک‌لیست پیشنهادی</StatusPill>
                  <strong>اقدامات قابل بررسی برای «{suggestionEvent.title}»</strong>
                </div>
                <IconButton title="بستن پیشنهادها" onClick={onCloseSuggestion}>
                  <X size={16} />
                </IconButton>
              </div>
              <p>
                این موارد صرفاً راهنمای مدیریتی‌اند؛ موعد قانونی هر اقدام را پس از بررسی متن ابلاغیه تعیین کن.
              </p>
              <div className="suggestion-list">
                {suggestionEvent.suggestions.map((title) => (
                  <div key={title}>
                    <span>{title}</span>
                    <button
                      type="button"
                      className="button button-small button-outline"
                      onClick={() => onAddSuggested(title, suggestionEvent.id)}
                    >
                      <Plus size={14} /> تبدیل به اقدام
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {events.length ? (
            <div className="event-list">
              {events.map((event) => (
                <article className="event-item" key={event.id}>
                  <div className="event-marker"><span /></div>
                  <div className="event-body">
                    <div className="event-topline">
                      <StatusPill
                        tone={
                          (event.type || '').includes('کارشناس')
                            ? 'gold'
                            : (event.type || '').includes('لایحه')
                            ? 'green'
                            : (event.type || '').includes('رسیدگی') || (event.type || '').includes('رأی')
                            ? 'red'
                            : 'blue'
                        }
                      >
                        {event.type}
                      </StatusPill>
                      <time>{formatDate(event.occurredOn)}</time>
                    </div>
                    <strong>{event.title}</strong>
                    {event.description && <p>{event.description}</p>}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={History}
              title="هنوز رویدادی ثبت نشده"
              detail="می‌توانی با آپلود PDF سامانه اطلاع‌رسانی عدلیران تمام رویدادها را خودکار وارد کنی."
            />
          )}
        </div>
      )}

      {tab === 'timeline' && (
        <div className="detail-workspace">
          <div className="event-list timeline-large">
            {timelineItems.length ? (
              timelineItems.map((entry) => (
                <article className="event-item" key={entry.id}>
                  <div className="event-marker"><span /></div>
                  <div className="event-body">
                    <div className="event-topline">
                      <StatusPill
                        tone={
                          entry.kind === 'اتمام اقدام' || entry.kind === 'دریافت حق‌الوکاله' || entry.kind === 'ثبت لایحه'
                            ? 'green'
                            : entry.kind === 'ثبت مهلت' || entry.kind === 'هزینه پرداختی وکیل' || entry.kind.includes('کارشناس')
                            ? 'gold'
                            : 'blue'
                        }
                      >
                        {entry.kind}
                      </StatusPill>
                      <time>{formatDate(entry.date)}</time>
                    </div>
                    <strong>{entry.title}</strong>
                    {entry.description && <p>{entry.description}</p>}
                  </div>
                </article>
              ))
            ) : (
              <EmptyState icon={History} title="تایم‌لاین خالی است" detail="رویدادها، اقدامات و تراکنش‌های مالی این پرونده اینجا نمایش داده می‌شوند." />
            )}
          </div>
        </div>
      )}

      {tab === 'finance' && (
        <div className="detail-workspace">
          <div className="detail-section-heading">
            <div>
              <h3>خلاصه مالی این پرونده</h3>
              <p>نسبت وصول قرارداد: {toPersianDigits(fin.percentPaid)}٪</p>
            </div>
            <div className="finance-actions">
              <button type="button" className="button button-gold button-small" onClick={() => onOpenContractModal?.(item)}>
                <FileSignature size={14} /> تنظیم قرارداد
              </button>
              <button type="button" className="button button-primary button-small" onClick={() => onQuickTransaction?.(item.id, TRANSACTION_TYPES[0])}>
                <Plus size={14} /> دریافت
              </button>
              <button type="button" className="button button-outline button-small" onClick={() => onQuickTransaction?.(item.id, TRANSACTION_TYPES[1])}>
                <Plus size={14} /> هزینه
              </button>
              <button type="button" className="button button-outline button-small" onClick={() => onQuickTransaction?.(item.id, TRANSACTION_TYPES[2])}>
                <Plus size={14} /> قسط
              </button>
            </div>
          </div>

          {!fin.hasContract && (
            <div className="no-contract-cta">
              <div>
                <strong>قرارداد حق‌الوکاله این پرونده هنوز تنظیم نشده است</strong>
                <p>مبلغ قرارداد، پیش‌پرداخت، سهم همکار و اقساط ماهانه را همین‌جا مشخص کن.</p>
              </div>
              <button type="button" className="button button-primary button-small" onClick={() => onOpenContractModal?.(item)}>
                <FileSignature size={14} /> تنظیم قرارداد حق‌الوکاله
              </button>
            </div>
          )}

          <div className="progress-track finance-progress">
            <span style={{ width: `${fin.percentPaid}%` }} />
          </div>

          <div className="finance-summary-grid">
            <div><small>کل قرارداد حق‌الوکاله</small><strong>{money(fin.totalContract)}</strong></div>
            <div><small>وصولی کل</small><strong className="text-green">{money(fin.received)}</strong></div>
            <div><small>مانده مطالبات</small><strong className="text-gold">{money(fin.outstanding)}</strong></div>
            <div>
              <small>شرط نتیجه {fin.isSuccessFeeConverted ? '· تبدیل‌شده به مطالبه ✓' : ''}</small>
              <strong>{fin.isSuccessFeeConverted ? money(fin.realizedSuccessFee) : fin.successFeeInfo.label}</strong>
              {fin.successFeeInfo.detail && <small>{fin.successFeeInfo.detail}</small>}
            </div>
            <div><small>اقساط زمان‌بندی‌شده</small><strong>{money(fin.installments)}</strong></div>
            <div><small>هزینه‌های پرداختی وکیل</small><strong>{money(fin.expenses)}</strong></div>
            {(item.coCounselName || fin.coCounselShare > 0) && (
              <>
                <div><small>سهم همکار ({item.coCounselName || 'همکار'})</small><strong className="text-gold">{money(fin.coCounselShare)}</strong></div>
                <div><small>سهم خالص شما</small><strong className="text-green">{money(fin.netOwnerContract)}</strong></div>
              </>
            )}
          </div>

          {caseTx.length ? (
            <div className="table-scroll">
              <table className="ledger-table">
                <thead>
                  <tr><th>تاریخ</th><th>نوع</th><th>شرح</th><th>مبلغ</th><th>عملیات</th></tr>
                </thead>
                <tbody>
                  {caseTx.map((tx) => (
                    <tr key={tx.id}>
                      <td>
                        {formatDate(tx.occurredOn)}
                        {tx.dueOn && <span className="table-subline">سررسید: {formatDate(tx.dueOn)}</span>}
                      </td>
                      <td>
                        <StatusPill tone={tx.type === 'دریافت حق‌الوکاله' ? 'green' : tx.type === 'قسط توافقی / موعد پرداخت' ? 'blue' : 'gold'}>
                          {tx.type}
                        </StatusPill>
                      </td>
                      <td>
                        {tx.title}
                        {tx.note && <span className="table-subline">{tx.note}</span>}
                      </td>
                      <td className="num-cell">{money(tx.amount)}</td>
                      <td>
                        <div className="case-table-actions">
                          {tx.type === 'قسط توافقی / موعد پرداخت' && (
                            <button type="button" className="text-icon" onClick={() => onSettleInstallment?.(tx)}>
                              ثبت وصول
                            </button>
                          )}
                          <IconButton title="حذف تراکنش" danger onClick={() => onDeleteTransaction?.(tx)}>
                            <Trash2 size={14} />
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={Wallet} title="تراکنش مالی ثبت نشده" detail="دریافتی‌ها، هزینه‌های دادرسی و اقساط این پرونده را اینجا ثبت کن." />
          )}
        </div>
      )}

      {tab === 'checklist' && (
        <div className="detail-workspace">
          <div className="detail-section-heading">
            <div>
              <h3>چک‌لیست مدارک و پیگیری‌های پرونده</h3>
              <p>مستندات لازم، استعلامات و مقدمات تشکیل پرونده را تیک بزن.</p>
            </div>
            <button type="button" className="button button-outline button-small" onClick={loadStandardChecklist}>
              <Sparkles size={14} /> افزودن موارد استاندارد
            </button>
          </div>
          <form
            className="checklist-add-form"
            onSubmit={(e) => {
              e.preventDefault();
              addChecklistItem(newCheckText);
            }}
          >
            <input
              value={newCheckText}
              onChange={(e) => setNewCheckText(e.target.value)}
              placeholder="افزودن مدرک یا مورد جدید (مثلاً: اصل چک صیادی و گواهی عدم پرداخت)…"
            />
            <button type="submit" className="button button-primary button-small">
              <Plus size={14} /> افزودن
            </button>
          </form>
          {checklist.length ? (
            <div className="checklist-items">
              {checklist.map((chk) => (
                <div className={`checklist-row ${chk.done ? 'is-done' : ''}`} key={chk.id}>
                  <button type="button" className="checklist-toggle" onClick={() => toggleChecklistItem(chk.id)}>
                    {chk.done ? <CheckSquare size={18} /> : <Square size={18} />}
                    <span>{chk.text}</span>
                  </button>
                  <IconButton title="حذف مورد" danger onClick={() => removeChecklistItem(chk.id)}>
                    <Trash2 size={14} />
                  </IconButton>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="چک‌لیست خالی است"
              detail="می‌توانی با دکمه «افزودن موارد استاندارد» فهرست پایه مدارک وکالت را اضافه کنی."
            />
          )}
        </div>
      )}

      {tab === 'notes' && (
        <div className="detail-workspace">
          <div className="detail-info-grid detail-info-full">
            <div><small>عنوان کامل پرونده</small><strong>{item.title}</strong></div>
            <div><small>موکل و سمت</small><strong>{item.clientName} ({item.clientRole || '—'})</strong></div>
            <div><small>طرف مقابل</small><strong>{item.opponentName || 'ثبت نشده'}</strong></div>
            <div><small>وکیل همکار (تیم ما)</small><strong>{item.coCounselName || 'ثبت نشده'}</strong></div>
            <div><small>وکیل طرف مقابل</small><strong>{item.opposingCounsel || 'ثبت نشده'}</strong></div>
            <div><small>شماره / شناسه پرونده</small><strong dir="ltr">{item.uniqueCaseNumber || item.caseNumber || 'ثبت نشده'}</strong></div>
            <div><small>شماره بایگانی / ردیف فرعی</small><strong>{item.archiveNumber || '—'} / {item.subRow || '—'}</strong></div>
            <div><small>مجتمع قضایی و شعبه</small><strong>{item.complexName || '—'} · {item.branch || '—'}</strong></div>
            <div><small>نام قاضی / بازپرس</small><strong>{item.judgeName || 'ثبت نشده'}</strong></div>
            <div><small>برچسب‌ها</small><strong>{item.tags || 'ثبت نشده'}</strong></div>
            <div>
              <small>تاریخ ثبت در سامانه</small>
              <strong>{item.createdAt ? toPersianDigits(new Date(item.createdAt).toLocaleDateString('fa-IR')) : '—'}</strong>
            </div>
          </div>
          <div className="case-notes full-notes">
            <strong><FileText size={16} /> خلاصه موضوع، استراتژی دفاع و یادداشت‌ها</strong>
            <p>{item.notes || 'یادداشتی برای این پرونده ثبت نشده است.'}</p>
          </div>
        </div>
      )}
    </div>
  );
}
