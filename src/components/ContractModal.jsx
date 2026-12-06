import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle, Award, CalendarPlus, Check, Gavel, Plus, Scale,
  Sparkles, Users, Wallet, X
} from 'lucide-react';
import {
  addJalaliDays, addJalaliMonths, todayJalali, toPersianDigits
} from '../dateUtils';
import {
  financeTotals, formatSuccessFee, money, numberToPersianWords, toNumber
} from '../utils/helpers';
import { Field, JalaliDateInput, Modal, MoneyInput } from './UI';

export default function ContractModal({
  open,
  caseItem,
  transactions = [],
  onClose,
  onSaveContract
}) {
  const baseFeeRef = useRef(null);
  const existingFin = useMemo(() => financeTotals(caseItem, transactions), [caseItem, transactions]);

  const initialSuccessType =
    caseItem?.successFeeType === 'percent' && (Number(caseItem?.successFeePercent) || 0) > 0
      ? 'percent'
      : 'fixed';

  const [form, setForm] = useState(() => ({
    totalFee: String(caseItem?.totalFee || ''),
    advanceFee: String(caseItem?.advanceFee || ''),
    appealFee: String(caseItem?.appealFee || ''),
    executionFee: String(caseItem?.executionFee || ''),
    successFeeType: initialSuccessType,
    successFee: String(caseItem?.successFee || ''),
    successFeePercent:
      caseItem?.successFeePercent !== null && caseItem?.successFeePercent !== undefined
        ? String(caseItem.successFeePercent)
        : '',
    successFeeBaseValue: String(caseItem?.successFeeBaseValue || ''),
    coCounselName: caseItem?.coCounselName || '',
    coCounselSharePercent:
      caseItem?.coCounselSharePercent !== null && caseItem?.coCounselSharePercent !== undefined
        ? String(caseItem.coCounselSharePercent)
        : '',
    coCounselShareAmount: String(caseItem?.coCounselShareAmount || '')
  }));

  // Progressive disclosure toggles — auto-open only clauses that already have saved values
  const [showAppeal, setShowAppeal] = useState(() => (Number(caseItem?.appealFee) || 0) > 0);
  const [showExecution, setShowExecution] = useState(() => (Number(caseItem?.executionFee) || 0) > 0);
  const [showSuccessFee, setShowSuccessFee] = useState(
    () => (Number(caseItem?.successFee) || 0) > 0 || (Number(caseItem?.successFeePercent) || 0) > 0
  );
  const [showCoCounsel, setShowCoCounsel] = useState(
    () =>
      Boolean(caseItem?.coCounselName?.trim()) ||
      (Number(caseItem?.coCounselSharePercent) || 0) > 0 ||
      (Number(caseItem?.coCounselShareAmount) || 0) > 0
  );
  const [showInstallments, setShowInstallments] = useState(false);

  const [recordAdvanceNow, setRecordAdvanceNow] = useState(false);
  const [instCount, setInstCount] = useState(3);
  const [instInterval, setInstInterval] = useState('monthly');
  const [instStartJalali, setInstStartJalali] = useState(() => toPersianDigits(addJalaliMonths(todayJalali(), 1)));
  const [instCustomTotal, setInstCustomTotal] = useState('');
  const [validationError, setValidationError] = useState('');
  const [saving, setSaving] = useState(false);

  const baseFee = toNumber(form.totalFee);
  const appealFee = showAppeal ? toNumber(form.appealFee) : 0;
  const execFee = showExecution ? toNumber(form.executionFee) : 0;
  const totalContract = baseFee + appealFee + execFee;
  const advanceVal = toNumber(form.advanceFee);

  const successPctVal = showSuccessFee && form.successFeeType === 'percent'
    ? Number(form.successFeePercent) || 0
    : 0;
  const successBaseVal = showSuccessFee && form.successFeeType === 'percent'
    ? toNumber(form.successFeeBaseValue)
    : 0;
  const successFixedVal = showSuccessFee && form.successFeeType === 'fixed'
    ? toNumber(form.successFee)
    : 0;

  const hasValidSuccessFee =
    showSuccessFee &&
    ((form.successFeeType === 'fixed' && successFixedVal > 0) ||
      (form.successFeeType === 'percent' && successPctVal > 0 && successPctVal <= 100));

  const liveSuccessInfo = useMemo(
    () =>
      formatSuccessFee(
        showSuccessFee
          ? {
              successFeeType: form.successFeeType,
              successFee: successFixedVal,
              successFeePercent: successPctVal,
              successFeeBaseValue: successBaseVal
            }
          : null
      ),
    [showSuccessFee, form.successFeeType, successFixedVal, successPctVal, successBaseVal]
  );

  const sharePct = showCoCounsel ? Math.max(0, Math.min(100, Number(form.coCounselSharePercent) || 0)) : 0;
  const coCounselShare = showCoCounsel
    ? sharePct > 0
      ? Math.round((totalContract * sharePct) / 100)
      : toNumber(form.coCounselShareAmount)
    : 0;
  const netOwnerContract = Math.max(0, totalContract - coCounselShare);

  const projectedReceived =
    Math.max(0, Number(caseItem?.paidFee) || 0) +
    existingFin.receiptRows.reduce((s, tx) => s + (Number(tx.amount) || 0), 0) +
    (recordAdvanceNow ? advanceVal : 0);
  const defaultInstallmentPool = Math.max(0, totalContract - projectedReceived);
  const installmentPool = instCustomTotal.trim() ? toNumber(instCustomTotal) : defaultInstallmentPool;

  const installmentPreview = useMemo(() => {
    if (!showInstallments || installmentPool <= 0 || instCount < 1) return [];
    const n = Math.min(24, Math.max(1, Number(instCount) || 1));
    const perPart = Math.floor(installmentPool / n);
    const remainder = installmentPool - perPart * n;
    const rows = [];
    for (let i = 0; i < n; i += 1) {
      const dueJalali =
        instInterval === 'biweekly'
          ? addJalaliDays(instStartJalali, i * 15)
          : addJalaliMonths(instStartJalali, i);
      rows.push({
        index: i + 1,
        title: `قسط ${toPersianDigits(i + 1)} از ${toPersianDigits(n)} حق‌الوکاله`,
        amount: i === n - 1 ? perPart + remainder : perPart,
        dueDateJalali: dueJalali ? toPersianDigits(dueJalali) : ''
      });
    }
    return rows;
  }, [showInstallments, installmentPool, instCount, instInterval, instStartJalali]);

  if (!open || !caseItem) return null;

  const removeAppeal = () => {
    setShowAppeal(false);
    setForm((prev) => ({ ...prev, appealFee: '' }));
  };

  const removeExecution = () => {
    setShowExecution(false);
    setForm((prev) => ({ ...prev, executionFee: '' }));
  };

  const removeSuccessFee = () => {
    setShowSuccessFee(false);
    setForm((prev) => ({
      ...prev,
      successFeeType: 'fixed',
      successFee: '',
      successFeePercent: '',
      successFeeBaseValue: ''
    }));
  };

  const removeCoCounsel = () => {
    setShowCoCounsel(false);
    setForm((prev) => ({
      ...prev,
      coCounselName: '',
      coCounselSharePercent: '',
      coCounselShareAmount: ''
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (showSuccessFee && form.successFeeType === 'percent' && (successPctVal < 0 || successPctVal > 100)) {
      setValidationError('درصد شرط نتیجه باید عددی بین ۱ تا ۱۰۰ باشد.');
      return;
    }

    if (baseFee <= 0 && !hasValidSuccessFee) {
      setValidationError(
        'وارد کردن مبلغ «حق‌الوکاله پایه» الزامی است (تنها در صورتی که قرارداد صرفاً بر مبنای «شرط نتیجه» تنظیم شده باشد، پر کردن شرط نتیجه کفایت می‌کند).'
      );
      baseFeeRef.current?.focus();
      return;
    }

    setValidationError('');
    setSaving(true);
    try {
      const ok = await onSaveContract({
        caseId: caseItem.id,
        contractData: {
          totalFee: baseFee,
          advanceFee: advanceVal,
          appealFee,
          executionFee: execFee,
          successFeeType: showSuccessFee ? form.successFeeType : 'fixed',
          successFee: successFixedVal,
          successFeePercent: showSuccessFee && form.successFeeType === 'percent' && successPctVal > 0 ? successPctVal : null,
          successFeeBaseValue: showSuccessFee && form.successFeeType === 'percent' ? successBaseVal : 0,
          coCounselName: showCoCounsel ? form.coCounselName.trim() : '',
          coCounselSharePercent: showCoCounsel && form.coCounselSharePercent !== '' ? sharePct : null,
          coCounselShareAmount: showCoCounsel ? (sharePct > 0 ? coCounselShare : toNumber(form.coCounselShareAmount)) : 0
        },
        recordAdvanceNow: recordAdvanceNow && advanceVal > 0 ? advanceVal : 0,
        installments: showInstallments ? installmentPreview.filter((r) => r.amount > 0 && r.dueDateJalali) : []
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  const showBaseError = Boolean(validationError && baseFee <= 0 && !hasValidSuccessFee);
  const summaryCols = 1 + (liveSuccessInfo.hasSuccessFee ? 1 : 0) + (showCoCounsel ? 2 : 0);

  return (
    <Modal
      elevated
      wide
      title={`تنظیم قرارداد حق‌الوکاله — ${caseItem.title}`}
      subtitle={`موکل: ${caseItem.clientName} · مبلغ را به تومان وارد کن؛ بندهای اضافی را فقط در صورت نیاز اضافه نما.`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="contract-form" noValidate>
        {/* Dynamic Compact Live Summary Strip */}
        <div
          className="contract-live-summary"
          style={{ gridTemplateColumns: `repeat(${Math.min(summaryCols, 3)}, minmax(0, 1fr))` }}
        >
          <div>
            <small>جمع قرارداد قطعی</small>
            <strong>{money(totalContract)}</strong>
            {totalContract > 0 && <em>{numberToPersianWords(totalContract, 'تومان')}</em>}
          </div>

          {liveSuccessInfo.hasSuccessFee && (
            <div>
              <small>شرط نتیجه (جداگانه)</small>
              <strong className="text-gold">{liveSuccessInfo.label}</strong>
              {liveSuccessInfo.detail && <em>{liveSuccessInfo.detail}</em>}
            </div>
          )}

          {showCoCounsel && (
            <>
              <div>
                <small>سهم همکار {sharePct > 0 ? `(${toPersianDigits(sharePct)}٪)` : ''}</small>
                <strong className="text-gold">{money(coCounselShare)}</strong>
              </div>
              <div>
                <small>سهم خالص شما</small>
                <strong className="text-green">{money(netOwnerContract)}</strong>
              </div>
            </>
          )}
        </div>

        {/* Core 2 Fields Only — Clean & Focused */}
        <div className="form-grid">
          <Field
            label={hasValidSuccessFee ? 'حق‌الوکاله پایه / مرحله بدوی (اختیاری)' : 'حق‌الوکاله پایه / مرحله بدوی *'}
            hint="اصل حق‌الوکاله توافق‌شده در قرارداد"
          >
            <MoneyInput
              inputRef={baseFeeRef}
              hasError={showBaseError}
              value={form.totalFee}
              onChange={(v) => {
                setForm((prev) => ({ ...prev, totalFee: v }));
                if (validationError && toNumber(v) > 0) setValidationError('');
              }}
              placeholder="مثلاً ۵۰,۰۰۰,۰۰۰"
            />
          </Field>

          <Field
            label="پیش‌پرداخت / دریافتی اولیه"
            hint="مبلغ علی‌الحساب هنگام امضای قرارداد (در صورت وجود)"
          >
            <MoneyInput
              value={form.advanceFee}
              onChange={(v) => setForm((prev) => ({ ...prev, advanceFee: v }))}
              placeholder="مثلاً ۲۰,۰۰۰,۰۰۰"
            />
          </Field>

          {advanceVal > 0 && (
            <label className="check-field field-full contract-check-highlight">
              <input
                type="checkbox"
                checked={recordAdvanceNow}
                onChange={(e) => setRecordAdvanceNow(e.target.checked)}
              />
              <span>
                مبلغ پیش‌پرداخت (<b>{money(advanceVal)}</b>) دریافت شده است — همین الان به‌عنوان اولین وصولی در کاردکس ثبت شود
              </span>
            </label>
          )}
        </div>

        {/* Inline Validation Error Banner (matches AdliranImportModal design) */}
        {validationError && (
          <div className="adliran-error" role="alert">
            <AlertCircle size={16} />
            <span>{validationError}</span>
          </div>
        )}

        {/* Progressive Disclosure Chips Bar */}
        <div className="contract-addons-bar">
          <small className="contract-addons-label">
            <Plus size={13} /> افزودن بندهای اختیاری قرارداد (در صورت نیاز):
          </small>
          <div className="contract-addons-chips">
            {!showAppeal && (
              <button type="button" className="contract-addon-chip" onClick={() => setShowAppeal(true)}>
                <Plus size={13} /> حق‌الوکاله تجدیدنظر
              </button>
            )}
            {!showExecution && (
              <button type="button" className="contract-addon-chip" onClick={() => setShowExecution(true)}>
                <Plus size={13} /> حق‌الوکاله مرحله اجرا
              </button>
            )}
            {!showSuccessFee && (
              <button
                type="button"
                className="contract-addon-chip contract-addon-chip-gold"
                onClick={() => setShowSuccessFee(true)}
              >
                <Plus size={13} /> شرط نتیجه (مبلغ یا درصد)
              </button>
            )}
            {!showCoCounsel && (
              <button type="button" className="contract-addon-chip" onClick={() => setShowCoCounsel(true)}>
                <Plus size={13} /> وکیل همکار و تسهیم
              </button>
            )}
            {!showInstallments && (
              <button type="button" className="contract-addon-chip" onClick={() => setShowInstallments(true)}>
                <Plus size={13} /> تقسیط خودکار در تقویم
              </button>
            )}
            {showAppeal && showExecution && showSuccessFee && showCoCounsel && showInstallments && (
              <span className="muted" style={{ fontSize: '10px' }}>همه بندهای اختیاری اضافه شده‌اند.</span>
            )}
          </div>
        </div>

        {/* Optional Card: Appeal &/or Execution Stages */}
        {(showAppeal || showExecution) && (
          <div className="contract-addon-card">
            <div className="contract-addon-head">
              <strong><Scale size={14} /> حق‌الوکاله مراحل بعدی دادرسی</strong>
              <div className="contract-addon-head-actions">
                {showAppeal && (
                  <button type="button" className="text-icon danger-text" onClick={removeAppeal}>
                    <X size={13} /> حذف تجدیدنظر
                  </button>
                )}
                {showExecution && (
                  <button type="button" className="text-icon danger-text" onClick={removeExecution}>
                    <X size={13} /> حذف اجرا
                  </button>
                )}
              </div>
            </div>
            <div className={`form-grid ${showAppeal && showExecution ? '' : 'single-column'}`}>
              {showAppeal && (
                <Field label="حق‌الوکاله مرحله تجدیدنظر">
                  <MoneyInput
                    value={form.appealFee}
                    onChange={(v) => setForm((prev) => ({ ...prev, appealFee: v }))}
                    quickChips={false}
                    placeholder="مبلغ توافقی تجدیدنظر"
                  />
                </Field>
              )}
              {showExecution && (
                <Field label="حق‌الوکاله مرحله اجرا">
                  <MoneyInput
                    value={form.executionFee}
                    onChange={(v) => setForm((prev) => ({ ...prev, executionFee: v }))}
                    quickChips={false}
                    placeholder="مبلغ توافقی اجرای احکام / ثبت"
                  />
                </Field>
              )}
            </div>
          </div>
        )}

        {/* Optional Card: Dual-Mode Success Fee (Fixed Amount OR % of Judgment Value) */}
        {showSuccessFee && (
          <div className="contract-addon-card contract-addon-card-gold">
            <div className="contract-addon-head">
              <strong><Award size={14} /> حق‌الوکاله شرط نتیجه (جداگانه)</strong>
              <button type="button" className="text-icon danger-text" onClick={removeSuccessFee}>
                <X size={13} /> حذف
              </button>
            </div>

            <div className="sf-mode-row">
              <div className="view-switch" role="group" aria-label="نوع محاسبه شرط نتیجه">
                <button
                  type="button"
                  className={form.successFeeType === 'fixed' ? 'active' : ''}
                  onClick={() => setForm((prev) => ({ ...prev, successFeeType: 'fixed' }))}
                >
                  مبلغ ثابت (تومان)
                </button>
                <button
                  type="button"
                  className={form.successFeeType === 'percent' ? 'active' : ''}
                  onClick={() => setForm((prev) => ({ ...prev, successFeeType: 'percent' }))}
                >
                  درصدی از ارزش محکوم‌به (%)
                </button>
              </div>
              <small className="muted">در درصد وصول فعلی جمع نمی‌شود تا مانده قطعی دقیق بماند.</small>
            </div>

            {form.successFeeType === 'fixed' ? (
              <Field label="مبلغ ثابت شرط نتیجه">
                <MoneyInput
                  value={form.successFee}
                  onChange={(v) => {
                    setForm((prev) => ({ ...prev, successFee: v }));
                    if (validationError && toNumber(v) > 0) setValidationError('');
                  }}
                  placeholder="مثلاً ۳۰,۰۰۰,۰۰۰"
                />
              </Field>
            ) : (
              <div className="form-grid">
                <Field label="درصد از ارزش ریالی محکوم‌به (%) *" hint="مثلاً ۱۰ درصد از مبلغ وصولی یا محکوم‌به">
                  <div className="sf-pct-input-wrap">
                    <input
                      dir="ltr"
                      type="number"
                      min="0.5"
                      max="100"
                      step="0.5"
                      value={form.successFeePercent}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((prev) => ({ ...prev, successFeePercent: val }));
                        if (validationError && Number(val) > 0 && Number(val) <= 100) setValidationError('');
                      }}
                      placeholder="مثلاً 10"
                    />
                    <span className="sf-pct-symbol">٪</span>
                  </div>
                  <div className="money-quick-chips">
                    {[5, 10, 15, 20].map((p) => (
                      <button
                        key={p}
                        type="button"
                        className={`money-chip ${Number(form.successFeePercent) === p ? 'money-chip-accent' : ''}`}
                        onClick={() => {
                          setForm((prev) => ({ ...prev, successFeePercent: String(p) }));
                          if (validationError) setValidationError('');
                        }}
                      >
                        {toPersianDigits(p)}٪
                      </button>
                    ))}
                  </div>
                </Field>

                <Field
                  label="برآورد ارزش ریالی خواسته / محکوم‌به (اختیاری)"
                  hint="اگر فعلاً مشخص نیست خالی بگذار"
                >
                  <MoneyInput
                    value={form.successFeeBaseValue}
                    onChange={(v) => setForm((prev) => ({ ...prev, successFeeBaseValue: v }))}
                    quickChips={false}
                    placeholder="مثلاً ۲,۰۰۰,۰۰۰,۰۰۰"
                  />
                </Field>

                {successPctVal > 0 && successPctVal <= 100 && (
                  <div className="sf-percent-preview field-full">
                    <Gavel size={14} />
                    <span>
                      {successBaseVal > 0 ? (
                        <>
                          <b>{toPersianDigits(successPctVal)}٪</b> از {money(successBaseVal)} = برآورد{' '}
                          <b>{money(Math.round((successBaseVal * successPctVal) / 100))}</b>
                          {' '}({numberToPersianWords(Math.round((successBaseVal * successPctVal) / 100), 'تومان')})
                        </>
                      ) : (
                        <>
                          در قرارداد و صورتحساب ثبت می‌شود: <b>{toPersianDigits(successPctVal)}٪ از ارزش ریالی محکوم‌به</b>
                        </>
                      )}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Optional Card: Co-Counsel & Fee Split */}
        {showCoCounsel && (
          <div className="contract-addon-card">
            <div className="contract-addon-head">
              <strong><Users size={14} /> وکیل همکار و تسهیم حق‌الوکاله</strong>
              <button type="button" className="text-icon danger-text" onClick={removeCoCounsel}>
                <X size={13} /> حذف
              </button>
            </div>
            <div className="form-grid form-grid-3">
              <Field label="نام وکیل همکار (تیم ما)">
                <input
                  value={form.coCounselName}
                  onChange={(e) => setForm((prev) => ({ ...prev, coCounselName: e.target.value }))}
                  placeholder="نام وکیل همکار"
                />
              </Field>
              <Field label="درصد سهم همکار (%)" hint="محاسبه خودکار از جمع کل">
                <input
                  dir="ltr"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={form.coCounselSharePercent}
                  onChange={(e) => setForm((prev) => ({ ...prev, coCounselSharePercent: e.target.value }))}
                  placeholder="مثلاً 50"
                />
              </Field>
              <Field label="یا مبلغ ثابت سهم همکار">
                <MoneyInput
                  value={sharePct > 0 ? String(coCounselShare) : form.coCounselShareAmount}
                  onChange={(v) =>
                    setForm((prev) => ({ ...prev, coCounselSharePercent: '', coCounselShareAmount: v }))
                  }
                  quickChips={false}
                  placeholder="مبلغ ثابت"
                />
              </Field>
            </div>
          </div>
        )}

        {/* Optional Card: Auto-Installment Schedule */}
        {showInstallments && (
          <div className="contract-addon-card">
            <div className="contract-addon-head">
              <strong><CalendarPlus size={14} /> تقسیط خودکار مانده و ثبت در تقویم سبز</strong>
              <button type="button" className="text-icon danger-text" onClick={() => setShowInstallments(false)}>
                <X size={13} /> حذف
              </button>
            </div>
            <div className="contract-inst-body">
              <div className="form-grid form-grid-3">
                <Field label="مبلغ قابل تقسیط (پیش‌فرض: مانده)">
                  <MoneyInput
                    value={instCustomTotal !== '' ? instCustomTotal : String(defaultInstallmentPool)}
                    onChange={(v) => setInstCustomTotal(v)}
                    quickChips={false}
                  />
                </Field>
                <Field label="تعداد اقساط">
                  <select value={instCount} onChange={(e) => setInstCount(Number(e.target.value))}>
                    {[2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                      <option key={n} value={n}>{toPersianDigits(n)} قسط</option>
                    ))}
                  </select>
                </Field>
                <Field label="فاصله زمانی اقساط">
                  <select value={instInterval} onChange={(e) => setInstInterval(e.target.value)}>
                    <option value="monthly">ماهانه (یک‌ماهه)</option>
                    <option value="biweekly">هر ۱۵ روز</option>
                  </select>
                </Field>
              </div>
              <Field label="تاریخ سررسید قسط اول (شمسی)">
                <JalaliDateInput
                  value={instStartJalali}
                  onChange={setInstStartJalali}
                  quickOffsets
                />
              </Field>

              {installmentPreview.length > 0 ? (
                <div className="inst-preview-list">
                  <small className="muted"><Sparkles size={12} /> پیش‌نمایش اقساطی که در کاردکس و تقویم ثبت می‌شوند:</small>
                  {installmentPreview.map((row) => (
                    <div className="inst-preview-row" key={row.index}>
                      <span>{row.title}</span>
                      <strong>{money(row.amount)}</strong>
                      <time>{row.dueDateJalali}</time>
                    </div>
                  ))}
                </div>
              ) : (
                <small className="muted">برای نمایش اقساط، ابتدا حق‌الوکاله پایه یا مبلغ قابل تقسیط را وارد کن.</small>
              )}
            </div>
          </div>
        )}

        <div className="form-actions">
          <button type="button" className="button button-ghost" onClick={onClose}>انصراف</button>
          <button type="submit" className="button button-primary" disabled={saving}>
            {saving ? <span className="spinner" /> : <Check size={16} />}
            ذخیره قرارداد حق‌الوکاله
            {showInstallments && installmentPreview.length > 0
              ? ` + ثبت ${toPersianDigits(installmentPreview.length)} قسط`
              : ''}
          </button>
        </div>
      </form>
    </Modal>
  );
}
