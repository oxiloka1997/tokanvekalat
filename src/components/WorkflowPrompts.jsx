import React, { useMemo, useState } from 'react';
import {
  Award, CalendarClock, Check, CheckCircle2, FileText, Gavel,
  Link2, Scale, Search, Sparkles, Trophy, Wallet
} from 'lucide-react';
import { addJalaliDays, todayJalali, toPersianDigits } from '../dateUtils';
import {
  formatSuccessFee, money, normalizeCaseCode, numberToPersianWords,
  RELATION_TYPES, toNumber
} from '../utils/helpers';
import { Field, JalaliDateInput, Modal, MoneyInput, StatusPill } from './UI';

const HEARING_QUICK_NOTES = [
  'جلسه برگزار شد و لایحه دفاعیه به دادگاه تقدیم گردید.',
  'ختم رسیدگی اعلام شد؛ پرونده آماده صدور رأی است.',
  'وقت رسیدگی به لحاظ استعلام / تکمیل تحقیقات تجدید شد.',
  'قرار ارجاع امر به کارشناس رسمی دادگستری صادر شد.'
];

/**
 * Workflow Prompt #1: Opens automatically when a Hearing ('جلسه') task is checked off.
 * Captures hearing minutes, optional next hearing/supervision date, and optional expert order task.
 */
export function HearingOutcomeModal({ open, task, caseItem, onClose, onSaveOutcome }) {
  const [summaryText, setSummaryText] = useState('');
  const [markHearingClosed, setMarkHearingClosed] = useState(false);

  const [addNextSchedule, setAddNextSchedule] = useState(false);
  const [nextScheduleType, setNextScheduleType] = useState('جلسه');
  const [nextDateJalali, setNextDateJalali] = useState(() => toPersianDigits(addJalaliDays(todayJalali(), 30)));
  const [nextTime, setNextTime] = useState('09:30');
  const [nextTitle, setNextTitle] = useState('');

  const [addExpertOrder, setAddExpertOrder] = useState(false);
  const [expertDueJalali, setExpertDueJalali] = useState(() => toPersianDigits(addJalaliDays(todayJalali(), 7)));
  const [saving, setSaving] = useState(false);

  if (!open || !task || !caseItem) return null;

  const applyQuickChip = (text) => {
    setSummaryText((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text));
    if (text.includes('ختم رسیدگی')) setMarkHearingClosed(true);
    if (text.includes('کارشناس')) setAddExpertOrder(true);
    if (text.includes('تجدید شد')) setAddNextSchedule(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const ok = await onSaveOutcome({
        caseItem,
        task,
        summaryText: summaryText.trim(),
        markHearingClosed,
        addNextSchedule,
        nextScheduleType,
        nextDateJalali: nextDateJalali.trim(),
        nextTime: nextScheduleType === 'جلسه' ? nextTime : '',
        nextTitle: nextTitle.trim(),
        addExpertOrder,
        expertDueJalali: expertDueJalali.trim()
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      elevated
      wide
      title={`ثبت خروجی جلسه رسیدگی — ${caseItem.title}`}
      subtitle={`جلسه «${task.title}» انجام‌شده ثبت شد. خروجی و قدم بعدی را همین‌جا ثبت کن تا پرونده از مسیر خارج نشود.`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="workflow-form">
        <div className="workflow-hero">
          <span className="workflow-hero-ico"><Gavel size={20} /></span>
          <div>
            <strong>زنجیره هوشمند پس از جلسه رسیدگی</strong>
            <small>موکل: {caseItem.clientName} · {caseItem.branch || 'مرجع ثبت نشده'}</small>
          </div>
        </div>

        {/* 1. Minutes / Summary */}
        <div className="workflow-card">
          <div className="workflow-card-head">
            <strong><FileText size={14} /> ۱. خلاصه صورت‌جلسه و نتیجه جلسه</strong>
            <small className="muted">در رویدادهای پرونده ثبت می‌شود</small>
          </div>
          <div className="quick-chips-row">
            {HEARING_QUICK_NOTES.map((chip) => (
              <button
                key={chip}
                type="button"
                className="snippet-chip"
                onClick={() => applyQuickChip(chip)}
              >
                + {chip.slice(0, 42)}{chip.length > 42 ? '…' : ''}
              </button>
            ))}
          </div>
          <Field label="شرح صورت‌جلسه / تصمیم دادگاه">
            <textarea
              rows="3"
              value={summaryText}
              onChange={(e) => setSummaryText(e.target.value)}
              placeholder="خلاصه دفاعیات، اظهارات طرف مقابل یا دستور قاضی در جلسه…"
            />
          </Field>
          <label className="check-field">
            <input
              type="checkbox"
              checked={markHearingClosed}
              onChange={(e) => setMarkHearingClosed(e.target.checked)}
            />
            <span>ختم رسیدگی اعلام شده (پرونده در انتظار صدور رأی است)</span>
          </label>
        </div>

        {/* 2. Next Hearing or Supervision Schedule */}
        <div className={`workflow-card ${addNextSchedule ? 'is-active' : ''}`}>
          <label className="check-field workflow-toggle-head">
            <input
              type="checkbox"
              checked={addNextSchedule}
              onChange={(e) => setAddNextSchedule(e.target.checked)}
            />
            <strong><CalendarClock size={14} /> ۲. ثبت وقت رسیدگی یا وقت نظارت بعدی</strong>
          </label>

          {addNextSchedule && (
            <div className="workflow-card-body">
              <div className="view-switch">
                <button
                  type="button"
                  className={nextScheduleType === 'جلسه' ? 'active' : ''}
                  onClick={() => setNextScheduleType('جلسه')}
                >
                  جلسه رسیدگی بعدی
                </button>
                <button
                  type="button"
                  className={nextScheduleType === 'پیگیری اداری' ? 'active' : ''}
                  onClick={() => setNextScheduleType('پیگیری اداری')}
                >
                  وقت نظارت / پیگیری شعبه
                </button>
              </div>

              <div className="form-grid">
                <Field label={nextScheduleType === 'جلسه' ? 'تاریخ جلسه بعدی (شمسی) *' : 'تاریخ وقت نظارت (شمسی) *'}>
                  <JalaliDateInput
                    required
                    quickOffsets
                    value={nextDateJalali}
                    onChange={setNextDateJalali}
                  />
                </Field>
                {nextScheduleType === 'جلسه' ? (
                  <Field label="ساعت جلسه *">
                    <input
                      type="time"
                      required
                      value={nextTime}
                      onChange={(e) => setNextTime(e.target.value)}
                    />
                  </Field>
                ) : (
                  <Field label="موضوع وقت نظارت">
                    <input
                      value={nextTitle}
                      onChange={(e) => setNextTitle(e.target.value)}
                      placeholder="مثلاً: پیگیری پاسخ استعلام ثبت / صدور رأی"
                    />
                  </Field>
                )}
              </div>
              {nextScheduleType === 'جلسه' && (
                <Field label="عنوان جلسه (اختیاری)">
                  <input
                    value={nextTitle}
                    onChange={(e) => setNextTitle(e.target.value)}
                    placeholder="پیش‌فرض: ادامه جلسه رسیدگی"
                  />
                </Field>
              )}
            </div>
          )}
        </div>

        {/* 3. Expert Opinion Order */}
        <div className={`workflow-card ${addExpertOrder ? 'is-active' : ''}`}>
          <label className="check-field workflow-toggle-head">
            <input
              type="checkbox"
              checked={addExpertOrder}
              onChange={(e) => setAddExpertOrder(e.target.checked)}
            />
            <strong><Scale size={14} /> ۳. قرار کارشناسی صادر شد (ثبت رویداد + مهلت پرداخت دستمزد)</strong>
          </label>
          {addExpertOrder && (
            <div className="workflow-card-body">
              <Field label="موعد پرداخت دستمزد / پیگیری کارشناسی (شمسی)" hint="معمولاً ظرف ۷ روز از ابلاغ اخطار پرداخت دستمزد">
                <JalaliDateInput
                  quickOffsets
                  value={expertDueJalali}
                  onChange={setExpertDueJalali}
                />
              </Field>
            </div>
          )}
        </div>

        <div className="form-actions">
          <button type="button" className="button button-ghost" onClick={onClose}>
            فعلاً رد شو
          </button>
          <button type="submit" className="button button-primary" disabled={saving}>
            {saving ? <span className="spinner" /> : <Check size={16} />}
            ثبت خروجی و ادامه زنجیره
          </button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * Workflow Prompt #2: Opens when a case transitions to 'مختومه' + 'برد'.
 * Offers 1-click actions:
 *   1. Register Execution Petition Task (صدور اجرائیه)
 *   2. Convert Success Fee (fixed or % of judgment) into an active financial receivable (مطالبه)
 */
export function CaseWonWorkflowModal({
  open,
  caseItem,
  existingTasks = [],
  onClose,
  onCreateExecutionTask,
  onConvertSuccessFee
}) {
  const sfInfo = useMemo(() => formatSuccessFee(caseItem), [caseItem]);
  const alreadyHasExecTask = useMemo(
    () =>
      Boolean(caseItem?.executionRequestedAt) ||
      existingTasks.some(
        (t) =>
          t.caseId === caseItem?.id &&
          /اجرائیه|اجراییه|اجرای حکم/.test(t.title || '') &&
          t.status !== 'انجام‌شده'
      ),
    [caseItem, existingTasks]
  );

  const [execTitle, setExecTitle] = useState('درخواست صدور اجرائیه و پیگیری اجرای حکم قطعی');
  const [execDueJalali, setExecDueJalali] = useState(() => toPersianDigits(addJalaliDays(todayJalali(), 3)));
  const [moveToExecutionStage, setMoveToExecutionStage] = useState(false);
  const [execDone, setExecDone] = useState(false);
  const [execBusy, setExecBusy] = useState(false);

  const [finalJudgmentValue, setFinalJudgmentValue] = useState(() =>
    String(caseItem?.successFeeBaseValue || '')
  );
  const [claimAmount, setClaimAmount] = useState(() => {
    if (sfInfo.type === 'fixed' && sfInfo.estimatedAmount > 0) return String(sfInfo.estimatedAmount);
    if (sfInfo.type === 'percent' && sfInfo.estimatedAmount > 0) return String(sfInfo.estimatedAmount);
    return '';
  });
  const [claimDueJalali, setClaimDueJalali] = useState(() => toPersianDigits(addJalaliDays(todayJalali(), 10)));
  const [feeDone, setFeeDone] = useState(false);
  const [feeBusy, setFeeBusy] = useState(false);

  if (!open || !caseItem) return null;

  const isSuccessConverted = Boolean(caseItem.successFeeConvertedAt || (Number(caseItem.realizedSuccessFee) || 0) > 0 || feeDone);
  const pctNum = Number(caseItem.successFeePercent) || 0;

  const handleJudgmentChange = (val) => {
    setFinalJudgmentValue(val);
    const num = toNumber(val);
    if (sfInfo.type === 'percent' && pctNum > 0 && num > 0) {
      setClaimAmount(String(Math.round((num * pctNum) / 100)));
    }
  };

  const runExecutionTask = async () => {
    if (!execTitle.trim()) return;
    setExecBusy(true);
    const ok = await onCreateExecutionTask({
      caseItem,
      title: execTitle.trim(),
      dueDateJalali: execDueJalali.trim(),
      moveToExecutionStage
    });
    setExecBusy(false);
    if (ok) setExecDone(true);
  };

  const runConvertSuccessFee = async () => {
    const amount = toNumber(claimAmount);
    if (amount <= 0) return;
    setFeeBusy(true);
    const ok = await onConvertSuccessFee({
      caseItem,
      amount,
      dueDateJalali: claimDueJalali.trim(),
      finalJudgmentValue: toNumber(finalJudgmentValue)
    });
    setFeeBusy(false);
    if (ok) setFeeDone(true);
  };

  return (
    <Modal
      elevated
      wide
      title={`پرونده با برد مختومه شد — ${caseItem.title}`}
      subtitle={`موکل: ${caseItem.clientName} · اقدامات کلیدی پس از پیروزی در پرونده را با یک کلیک فعال کن.`}
      onClose={onClose}
    >
      <div className="workflow-form">
        <div className="workflow-hero workflow-hero-gold">
          <span className="workflow-hero-ico workflow-hero-ico-gold"><Trophy size={21} /></span>
          <div>
            <strong>تبریک! وضعیت پرونده به «مختومه با برد» ثبت شد</strong>
            <small>برای جلوگیری از وقفه در اجرای حکم و وصول حق‌الوکاله شرط نتیجه، دو اقدام سریع زیر آماده است:</small>
          </div>
        </div>

        {/* Action Card 1: Execution Petition */}
        <div className={`workflow-card ${execDone || alreadyHasExecTask ? 'workflow-card-done' : ''}`}>
          <div className="workflow-card-head">
            <strong><Gavel size={15} /> ۱. ثبت اقدام صدور اجرائیه</strong>
            {(execDone || alreadyHasExecTask) && (
              <StatusPill tone="green"><CheckCircle2 size={12} /> ثبت‌شده</StatusPill>
            )}
          </div>
          {execDone ? (
            <p className="workflow-done-note">اقدام صدور اجرائیه با موفقیت در کارتابل اقدامات و تقویم ثبت شد.</p>
          ) : (
            <div className="workflow-card-body">
              <div className="form-grid">
                <Field label="عنوان اقدام اجرایی">
                  <input value={execTitle} onChange={(e) => setExecTitle(e.target.value)} />
                </Field>
                <Field label="موعد پیگیری (شمسی)">
                  <JalaliDateInput quickOffsets value={execDueJalali} onChange={setExecDueJalali} />
                </Field>
              </div>
              <label className="check-field">
                <input
                  type="checkbox"
                  checked={moveToExecutionStage}
                  onChange={(e) => setMoveToExecutionStage(e.target.checked)}
                />
                <span>مرحله پرونده نیز هم‌زمان به «اجرای احکام» تغییر یابد</span>
              </label>
              <div>
                <button
                  type="button"
                  className="button button-primary button-small"
                  onClick={runExecutionTask}
                  disabled={execBusy || !execTitle.trim()}
                >
                  {execBusy ? <span className="spinner" /> : <Sparkles size={14} />}
                  ثبت اقدام صدور اجرائیه
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Action Card 2: Convert Success Fee to Receivable */}
        <div className={`workflow-card ${isSuccessConverted ? 'workflow-card-done' : ''}`}>
          <div className="workflow-card-head">
            <strong><Award size={15} /> ۲. تبدیل حق‌الوکاله شرط نتیجه به مطالبه</strong>
            {sfInfo.hasSuccessFee ? (
              <StatusPill tone="gold">قرارداد: {sfInfo.label}</StatusPill>
            ) : (
              <StatusPill tone="neutral">شرط نتیجه ثبت نشده</StatusPill>
            )}
          </div>

          {isSuccessConverted ? (
            <p className="workflow-done-note">
              حق‌الوکاله شرط نتیجه به مبلغ <b>{money(caseItem.realizedSuccessFee || toNumber(claimAmount))}</b> به مطالبات قطعی و کاردکس مالی اضافه شد.
            </p>
          ) : (
            <div className="workflow-card-body">
              {sfInfo.type === 'percent' && pctNum > 0 && (
                <Field
                  label={`مبلغ نهایی محکوم‌به برای محاسبه ${toPersianDigits(pctNum)}٪`}
                  hint="با وارد کردن ارزش محکوم‌به، مبلغ دقیق حق‌الوکاله شرط نتیجه خودکار حساب می‌شود."
                >
                  <MoneyInput
                    value={finalJudgmentValue}
                    onChange={handleJudgmentChange}
                    quickChips={false}
                    placeholder="ارزش ریالی محکوم‌به (تومان)"
                  />
                </Field>
              )}

              <div className="form-grid">
                <Field label="مبلغ نهایی مطالبه شرط نتیجه *">
                  <MoneyInput
                    value={claimAmount}
                    onChange={setClaimAmount}
                    quickChips={!sfInfo.hasSuccessFee}
                    placeholder="مبلغ مطالبه (تومان)"
                  />
                </Field>
                <Field label="سررسید مطالبه در تقویم مالی (شمسی)">
                  <JalaliDateInput quickOffsets value={claimDueJalali} onChange={setClaimDueJalali} />
                </Field>
              </div>

              {toNumber(claimAmount) > 0 && (
                <small className="muted">
                  با تأیید، مبلغ <b>{numberToPersianWords(toNumber(claimAmount), 'تومان')}</b> به «کل قرارداد» و «مانده قابل وصول» اضافه و به‌عنوان موعد پرداخت در کاردکس ثبت می‌شود.
                </small>
              )}

              <div>
                <button
                  type="button"
                  className="button button-gold button-small"
                  onClick={runConvertSuccessFee}
                  disabled={feeBusy || toNumber(claimAmount) <= 0}
                >
                  {feeBusy ? <span className="spinner" /> : <Wallet size={14} />}
                  تبدیل شرط نتیجه به مطالبه در کاردکس
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="form-actions">
          <button type="button" className="button button-primary" onClick={onClose}>
            بستن و بازگشت به پرونده
          </button>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Manual Related Case Linker Modal (supports linking cases with different 16-digit codes,
 * e.g., primary case -> execution case or incidental claim / دعوای طاری).
 */
export function LinkCaseModal({
  open,
  sourceCase,
  allCases = [],
  existingLinkedIds = [],
  onClose,
  onLinkCase
}) {
  const [query, setQuery] = useState('');
  const [selectedTargetId, setSelectedTargetId] = useState('');
  const [relation, setRelation] = useState(RELATION_TYPES[1]);
  const [saving, setSaving] = useState(false);

  const candidates = useMemo(() => {
    if (!sourceCase) return [];
    const excluded = new Set([sourceCase.id, ...existingLinkedIds]);
    const q = query.trim().toLocaleLowerCase('fa');
    return allCases
      .filter((c) => !c.deletedAt && !excluded.has(c.id))
      .filter((c) => {
        if (!q) return true;
        return [c.title, c.clientName, c.opponentName, c.uniqueCaseNumber, c.caseNumber, c.archiveNumber, c.branch]
          .join(' ')
          .toLocaleLowerCase('fa')
          .includes(q);
      })
      .sort((a, b) => {
        // Prioritize cases with same client name at the top
        const sameClientA = a.clientName === sourceCase.clientName ? 0 : 1;
        const sameClientB = b.clientName === sourceCase.clientName ? 0 : 1;
        if (sameClientA !== sameClientB) return sameClientA - sameClientB;
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      })
      .slice(0, 20);
  }, [allCases, sourceCase, existingLinkedIds, query]);

  if (!open || !sourceCase) return null;

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!selectedTargetId) return;
    setSaving(true);
    try {
      const ok = await onLinkCase(sourceCase, selectedTargetId, relation);
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      elevated
      wide
      title={`اتصال پرونده مرتبط به «${sourceCase.title}»`}
      subtitle="پرونده‌های با شناسه ۱۶ رقمی مشترک خودکار متصل می‌شوند؛ از اینجا پرونده‌های با کلاسه متفاوت (مثل اجرا یا دعوای طاری) را وصل کن."
      onClose={onClose}
    >
      <form onSubmit={handleConfirm} className="workflow-form">
        <Field label="نوع ارتباط در زنجیره پرونده">
          <div className="contract-addons-chips">
            {RELATION_TYPES.map((rel) => (
              <button
                key={rel}
                type="button"
                className={`contract-addon-chip ${relation === rel ? 'is-selected-chip' : ''}`}
                onClick={() => setRelation(rel)}
              >
                {relation === rel && <Check size={12} />} {rel}
              </button>
            ))}
          </div>
        </Field>

        <div className="search-box">
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جست‌وجوی پرونده مقصد بر اساس عنوان، موکل، شناسه ۱۶ رقمی یا شماره بایگانی…"
          />
        </div>

        <div className="link-candidate-list">
          {candidates.length ? (
            candidates.map((c) => {
              const isSelected = selectedTargetId === c.id;
              const code = normalizeCaseCode(c);
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`link-candidate-row ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => setSelectedTargetId(c.id)}
                >
                  <div className="link-cand-main">
                    <strong>{c.title}</strong>
                    <small>
                      موکل: {c.clientName} · {c.branch || 'مرجع ثبت نشده'}
                      {code ? ` · کلاسه ${toPersianDigits(code)}` : ''}
                    </small>
                  </div>
                  <div className="link-cand-badges">
                    <StatusPill tone="blue">{c.stage || 'بدوی'}</StatusPill>
                    {c.subRow && <StatusPill tone="neutral">ردیف {toPersianDigits(c.subRow)}</StatusPill>}
                    {isSelected && <StatusPill tone="green"><Check size={11} /> انتخاب‌شده</StatusPill>}
                  </div>
                </button>
              );
            })
          ) : (
            <p className="muted small-space" style={{ textAlign: 'center', padding: '18px' }}>
              پرونده دیگری برای اتصال یافت نشد.
            </p>
          )}
        </div>

        <div className="form-actions">
          <button type="button" className="button button-ghost" onClick={onClose}>انصراف</button>
          <button type="submit" className="button button-primary" disabled={saving || !selectedTargetId}>
            {saving ? <span className="spinner" /> : <Link2 size={15} />}
            اتصال دوطرفه به زنجیره پرونده
          </button>
        </div>
      </form>
    </Modal>
  );
}
