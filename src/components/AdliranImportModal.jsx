import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, ArrowLeftRight, CalendarClock, Check, CheckCircle2, Eraser,
  FileText, FileUp, Layers, RefreshCw, Scale, ShieldAlert, Sparkles,
  UploadCloud, UserPlus
} from 'lucide-react';
import {
  calculateLegalDeadline, formatDate, jalaliToISO, toPersianDigits
} from '../dateUtils';
import { CASE_STAGES, CLIENT_ROLES } from '../legalSuggestions';
import {
  extractTextFromAdliranPdf, getCasePhases, normalizePersian, normalizePhaseId,
  parseAdliranReport
} from '../utils/adliranParser';
import { CATEGORIES, joinPartyNames, splitPartyNames } from '../utils/helpers';
import { Field, JalaliDateInput, Modal, StatusPill } from './UI';

export default function AdliranImportModal({
  open,
  onClose,
  existingCases = [],
  existingEvents = [],
  targetCase = null,
  initialText = '',
  fromExtension = false,
  onCommitImport
}) {
  const [step, setStep] = useState('input');
  const [inputMode, setInputMode] = useState('pdf');
  const [pastedText, setPastedText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [parseError, setParseError] = useState('');
  const [parsed, setParsed] = useState(null);

  // 4-role interactive party & counsel selections
  const [selectedClients, setSelectedClients] = useState([]);
  const [selectedOpponents, setSelectedOpponents] = useState([]);
  const [selectedCoCounsels, setSelectedCoCounsels] = useState([]);
  const [selectedOpposingCounsels, setSelectedOpposingCounsels] = useState([]);

  // Editable automatic legal deadline suggestions (appeal 20d, expert 7d, defect 10d)
  const [deadlineDrafts, setDeadlineDrafts] = useState([]);

  const [form, setForm] = useState({
    title: '',
    clientName: '',
    clientRole: 'خواهان',
    opponentName: '',
    coCounselName: '',
    opposingCounsel: '',
    category: 'حقوقی',
    stage: 'بدوی',
    branch: '',
    complexName: '',
    caseNumber: '',
    archiveNumber: '',
    subRow: '',
    currentPhase: 'registered',
    syncMode: 'create',
    importScope: 'milestones',
    createNextTask: true
  });

  const fileInputRef = useRef(null);
  const autoHydratedRef = useRef('');

  const matchedExistingCase = useMemo(() => {
    if (targetCase) return targetCase;
    if (!parsed?.caseNumber) return null;
    const sameCodeCases = existingCases.filter(
      (c) =>
        !c.deletedAt &&
        (c.uniqueCaseNumber === parsed.caseNumber || c.caseNumber === parsed.caseNumber)
    );
    if (!sameCodeCases.length) return null;
    // Prefer exact same subRow if available
    if (parsed.subRow) {
      const exactSub = sameCodeCases.find((c) => String(c.subRow || '') === String(parsed.subRow));
      if (exactSub) return exactSub;
    }
    return sameCodeCases[0];
  }, [existingCases, parsed, targetCase]);

  const isNewSubRowForSameCode = Boolean(
    matchedExistingCase &&
    !targetCase &&
    parsed?.subRow &&
    matchedExistingCase.subRow &&
    String(parsed.subRow) !== String(matchedExistingCase.subRow)
  );

  const existingEventMatcher = useMemo(() => {
    if (!matchedExistingCase) return { keys: new Set(), seqDates: new Set(), descriptions: new Set() };
    const caseEvs = existingEvents.filter((e) => e.caseId === matchedExistingCase.id);
    return {
      keys: new Set(caseEvs.map((e) => e.adliranKey).filter(Boolean)),
      seqDates: new Set(
        caseEvs
          .filter((e) => e.seq && e.occurredOn)
          .map((e) => `${e.seq}|${e.occurredOn}`)
      ),
      descriptions: new Set(
        caseEvs
          .map((e) => normalizePersian(e.description || ''))
          .filter((d) => d.length > 20)
      )
    };
  }, [matchedExistingCase, existingEvents]);

  const isAlreadyStoredEvent = (ev) => {
    if (existingEventMatcher.keys.has(ev.adliranKey)) return true;
    if (ev.seq && ev.occurredOn && existingEventMatcher.seqDates.has(`${ev.seq}|${ev.occurredOn}`)) return true;
    const normDesc = normalizePersian(ev.description || '');
    if (normDesc.length > 20 && existingEventMatcher.descriptions.has(normDesc)) return true;
    return false;
  };

  const selectedEvents = useMemo(() => {
    if (!parsed) return [];
    const scoped =
      form.importScope === 'milestones'
        ? parsed.events.filter((e) => e.isMilestone)
        : parsed.events;
    if (form.syncMode === 'update' && matchedExistingCase) {
      return scoped.filter((ev) => !isAlreadyStoredEvent(ev));
    }
    return scoped;
  }, [parsed, form.importScope, form.syncMode, matchedExistingCase, existingEventMatcher]);

  const duplicateCount = useMemo(() => {
    if (!parsed || form.syncMode !== 'update' || !matchedExistingCase) return 0;
    const scoped =
      form.importScope === 'milestones'
        ? parsed.events.filter((e) => e.isMilestone)
        : parsed.events;
    return Math.max(0, scoped.length - selectedEvents.length);
  }, [parsed, form.importScope, form.syncMode, matchedExistingCase, selectedEvents.length]);

  const phaseTrack = useMemo(() => getCasePhases(form.category), [form.category]);

  useEffect(() => {
    if (!open || !initialText || !initialText.trim()) return;
    if (autoHydratedRef.current === initialText) return;
    autoHydratedRef.current = initialText;
    setInputMode('text');
    setPastedText(initialText);
    const result = parseAdliranReport(initialText);
    hydrateFromParsed(result);
  }, [open, initialText]);

  if (!open) return null;

  const syncRoleListsToForm = (nextClients, nextOpponents, nextCoCounsels, nextOpCounsels) => {
    setSelectedClients(nextClients);
    setSelectedOpponents(nextOpponents);
    setSelectedCoCounsels(nextCoCounsels);
    setSelectedOpposingCounsels(nextOpCounsels);
    setForm((prev) => ({
      ...prev,
      clientName: joinPartyNames(nextClients),
      opponentName: joinPartyNames(nextOpponents),
      coCounselName: joinPartyNames(nextCoCounsels),
      opposingCounsel: joinPartyNames(nextOpCounsels)
    }));
  };

  const togglePersonRole = (name, role) => {
    const rm = (arr) => arr.filter((x) => x !== name);
    let nextC = [...selectedClients];
    let nextO = [...selectedOpponents];
    let nextCo = [...selectedCoCounsels];
    let nextOpL = [...selectedOpposingCounsels];

    if (role === 'client') {
      if (nextC.includes(name)) nextC = rm(nextC);
      else { nextC = [...nextC, name]; nextO = rm(nextO); nextCo = rm(nextCo); nextOpL = rm(nextOpL); }
    } else if (role === 'opponent') {
      if (nextO.includes(name)) nextO = rm(nextO);
      else { nextO = [...nextO, name]; nextC = rm(nextC); nextCo = rm(nextCo); nextOpL = rm(nextOpL); }
    } else if (role === 'coCounsel') {
      if (nextCo.includes(name)) nextCo = rm(nextCo);
      else { nextCo = [...nextCo, name]; nextC = rm(nextC); nextO = rm(nextO); nextOpL = rm(nextOpL); }
    } else if (role === 'opposingCounsel') {
      if (nextOpL.includes(name)) nextOpL = rm(nextOpL);
      else { nextOpL = [...nextOpL, name]; nextC = rm(nextC); nextO = rm(nextO); nextCo = rm(nextCo); }
    }
    syncRoleListsToForm(nextC, nextO, nextCo, nextOpL);
  };

  const assignRemainingAsOpponents = () => {
    if (!parsed) return;
    const unassigned = parsed.detectedParties.filter(
      (n) =>
        !selectedClients.includes(n) &&
        !selectedOpponents.includes(n) &&
        !selectedCoCounsels.includes(n) &&
        !selectedOpposingCounsels.includes(n)
    );
    if (!unassigned.length) return;
    syncRoleListsToForm(selectedClients, [...selectedOpponents, ...unassigned], selectedCoCounsels, selectedOpposingCounsels);
  };

  const swapClientsAndOpponents = () => {
    const nextC = [...selectedOpponents];
    const nextO = [...selectedClients];
    setSelectedClients(nextC);
    setSelectedOpponents(nextO);
    setForm((prev) => ({
      ...prev,
      clientName: joinPartyNames(nextC),
      opponentName: joinPartyNames(nextO),
      clientRole: prev.clientRole === 'خواهان' ? 'خوانده' : prev.clientRole === 'خوانده' ? 'خواهان' : prev.clientRole
    }));
  };

  const clearRoleSelections = () => {
    syncRoleListsToForm([], [], [], []);
  };

  const updateDeadlineDraft = (id, patch) => {
    setDeadlineDrafts((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = { ...item, ...patch };
        if (patch.noticeDateJalali !== undefined || patch.days !== undefined) {
          const calc = calculateLegalDeadline(next.noticeDateJalali, next.days, { excludeNoticeAndActionDay: true });
          if (calc) {
            next.dueDateJalali = calc.finalDueJalali;
            next.dueDateIso = calc.finalDueIso;
            next.shiftedDays = calc.shiftedDays;
            next.shiftReasons = calc.shiftReasons;
          }
        }
        return next;
      })
    );
  };

  const hydrateFromParsed = (result) => {
    if (!result || !result.ok) {
      setParseError('ساختار گزارش روند پرونده عدلیران در فایل/متن شناسایی نشد. مطمئن شو فایل PDF خروجی سامانه اطلاع‌رسانی پرونده است.');
      return;
    }
    const sameCodeList = existingCases.filter(
      (c) =>
        !c.deletedAt &&
        result.caseNumber &&
        (c.uniqueCaseNumber === result.caseNumber || c.caseNumber === result.caseNumber)
    );
    const exactSubMatch = result.subRow
      ? sameCodeList.find((c) => String(c.subRow || '') === String(result.subRow))
      : null;
    const existing = targetCase || exactSubMatch || sameCodeList[0] || null;
    const detectedNewSubRow = Boolean(
      !targetCase && existing && result.subRow && existing.subRow && String(result.subRow) !== String(existing.subRow)
    );

    const initClients = existing?.clientName
      ? splitPartyNames(existing.clients?.length ? existing.clients : existing.clientName)
      : result.suggestedPlaintiffs || [];
    const initOpponents = existing?.opponentName
      ? splitPartyNames(existing.opponents?.length ? existing.opponents : existing.opponentName)
      : result.suggestedDefendants || [];
    const initCoCounsels = existing?.coCounselName ? splitPartyNames(existing.coCounselName) : [];
    const initOpCounsels = existing?.opposingCounsel ? splitPartyNames(existing.opposingCounsel) : [];

    const category = existing?.category || result.category || 'حقوقی';

    setParsed(result);
    setSelectedClients(initClients);
    setSelectedOpponents(initOpponents);
    setSelectedCoCounsels(initCoCounsels);
    setSelectedOpposingCounsels(initOpCounsels);
    setDeadlineDrafts(
      (result.suggestedDeadlines || []).map((d) => ({
        ...d,
        noticeDateJalali: toPersianDigits(d.noticeDateJalali || ''),
        dueDateJalali: toPersianDigits(d.dueDateJalali || '')
      }))
    );
    setForm({
      title: existing?.title || result.title || '',
      clientName: joinPartyNames(initClients),
      clientRole: existing?.clientRole || 'خواهان',
      opponentName: joinPartyNames(initOpponents),
      coCounselName: joinPartyNames(initCoCounsels),
      opposingCounsel: joinPartyNames(initOpCounsels),
      category,
      stage: result.stage || existing?.stage || 'بدوی',
      branch: result.branch || existing?.branch || '',
      complexName: result.complexName || existing?.complexName || '',
      caseNumber: result.caseNumber || existing?.caseNumber || '',
      archiveNumber: result.archiveNumber || existing?.archiveNumber || '',
      subRow: result.subRow || existing?.subRow || '',
      currentPhase: normalizePhaseId(result.detectedPhase, category),
      syncMode: existing && !detectedNewSubRow ? 'update' : 'create',
      importScope: result.events.length > 25 ? 'milestones' : 'all',
      createNextTask: Boolean(result.nextSupervisionJalali || result.nextHearingJalali)
    });
    setParseError('');
    setStep('preview');
  };

  const handlePdfFile = async (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setParseError('لطفاً فایل PDF سامانه اطلاع‌رسانی پرونده را انتخاب کن.');
      return;
    }
    setParsing(true);
    setParseError('');
    try {
      const text = await extractTextFromAdliranPdf(file);
      const result = parseAdliranReport(text);
      hydrateFromParsed(result);
    } catch (err) {
      console.error('PDF parse error:', err);
      setParseError(
        `خواندن مستقیم PDF با خطا مواجه شد (${err?.message || 'خطای رمزگشایی'}). می‌توانی از تب «چسباندن متن» متن داخل PDF را کپی و اینجا وارد کنی.`
      );
    } finally {
      setParsing(false);
    }
  };

  const handleParseText = () => {
    if (!pastedText.trim()) {
      setParseError('ابتدا متن گزارش روند پرونده را وارد کن.');
      return;
    }
    const result = parseAdliranReport(pastedText);
    hydrateFromParsed(result);
  };

  const handleCommit = async (e) => {
    e.preventDefault();
    if (!parsed) return;
    if (form.syncMode === 'create' && (!form.title.trim() || !form.clientName.trim())) {
      setParseError('عنوان پرونده و نام حداقل یک موکل الزامی است.');
      return;
    }
    setSaving(true);
    setParseError('');
    try {
      const clientsArr = splitPartyNames(form.clientName);
      const opponentsArr = splitPartyNames(form.opponentName);
      const coCounselsArr = splitPartyNames(form.coCounselName);
      const nextHearingIso = jalaliToISO(parsed.nextHearingJalali || '') || null;
      const nextSupIso = jalaliToISO(parsed.nextSupervisionJalali || '') || null;

      const approvedDeadlines = deadlineDrafts
        .filter((d) => d.selected && d.dueDateJalali && jalaliToISO(d.dueDateJalali))
        .map((d) => ({
          title: d.title,
          noticeDateJalali: d.noticeDateJalali,
          dueDateJalali: d.dueDateJalali,
          daysAllowed: Number(d.days) || 20,
          statutoryBasis: d.statutoryBasis
        }));

      const ok = await onCommitImport({
        mode: form.syncMode,
        existingCase: form.syncMode === 'update' ? matchedExistingCase : null,
        caseData: {
          title: form.title.trim(),
          clientName: joinPartyNames(clientsArr),
          clients: clientsArr,
          clientRole: form.clientRole,
          opponentName: joinPartyNames(opponentsArr),
          opponents: opponentsArr,
          coCounselName: joinPartyNames(coCounselsArr),
          coCounsels: coCounselsArr,
          opposingCounsel: joinPartyNames(form.opposingCounsel),
          category: form.category,
          stage: form.stage,
          status: form.stage === 'مختومه' ? 'مختومه' : 'در جریان',
          branch: form.branch.trim(),
          complexName: form.complexName.trim(),
          caseNumber: form.caseNumber.trim(),
          uniqueCaseNumber: form.caseNumber.trim(),
          archiveNumber: form.archiveNumber.trim(),
          subRow: form.subRow.trim(),
          currentPhase: normalizePhaseId(form.currentPhase, form.category),
          currentStatusNote: parsed.currentStatusNote || '',
          nextHearingDate: nextHearingIso,
          nextHearingTime: parsed.nextHearingTime || '',
          nextSupervisionDate: nextSupIso,
          registeredIso: parsed.registeredIso || null,
          lastAdliranSync: new Date().toISOString()
        },
        events: selectedEvents,
        deadlineTasks: approvedDeadlines,
        nextTask:
          form.createNextTask && (parsed.nextHearingJalali || parsed.nextSupervisionJalali)
            ? {
                title: parsed.nextHearingJalali
                  ? 'حضور در جلسه رسیدگی (استخراج‌شده از عدلیران)'
                  : `پیگیری وقت نظارت (${parsed.currentStatusLines[1] || 'اجرای دستور قاضی'})`,
                taskType: parsed.nextHearingJalali ? 'جلسه' : 'پیگیری اداری',
                dueDateJalali: parsed.nextHearingJalali || parsed.nextSupervisionJalali,
                sessionTime: parsed.nextHearingTime || '',
                priority: 'مهم',
                statutoryBasis: `استخراج خودکار از سامانه اطلاع‌رسانی پرونده (${toPersianDigits(parsed.caseNumber)})`
              }
            : null
      });
      if (ok) {
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const activePhaseObj = phaseTrack.find((p) => p.id === form.currentPhase) || phaseTrack[0];
  const otherLawyerSet = new Set(parsed?.detectedOtherLawyers || []);
  const allCandidates = parsed
    ? [...new Set([...(parsed.detectedOtherLawyers || []), ...(parsed.detectedParties || [])])]
    : [];
  const activeDeadlinesCount = deadlineDrafts.filter((d) => d.selected).length;

  return (
    <Modal
      elevated
      title={targetCase ? `به‌روزرسانی افزایشی «${targetCase.title}» از PDF عدلیران` : 'ساخت / به‌روزرسانی خودکار پرونده از PDF عدلیران'}
      subtitle="فایل PDF خروجی «سامانه اطلاع‌رسانی پرونده» (resultcase.adliran.ir) را آپلود کن؛ مهلت‌های اعتراض، وکیل همکار و رویدادهای جدید خودکار تحلیل می‌شوند."
      onClose={onClose}
      wide
    >
      {step === 'input' ? (
        <div className="adliran-step-input">
          <div className="view-switch adliran-mode-tabs">
            <button type="button" className={inputMode === 'pdf' ? 'active' : ''} onClick={() => setInputMode('pdf')}>
              <FileUp size={14} /> آپلود فایل PDF عدلیران
            </button>
            <button type="button" className={inputMode === 'text' ? 'active' : ''} onClick={() => setInputMode('text')}>
              <FileText size={14} /> چسباندن متن روند کار
            </button>
          </div>

          {inputMode === 'pdf' ? (
            <div
              className={`pdf-dropzone ${parsing ? 'is-busy' : ''}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handlePdfFile(file);
              }}
              onClick={() => !parsing && fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                style={{ display: 'none' }}
                onChange={(e) => {
                  handlePdfFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              {parsing ? (
                <>
                  <span className="spinner dropzone-spinner" />
                  <strong>در حال خواندن و تحلیل هوشمند فایل PDF…</strong>
                  <p>استخراج شعبه، وکلا، اصحاب دعوا، کارشناسان، رأی بدوی و محاسبه مهلت‌های قانونی</p>
                </>
              ) : (
                <>
                  <div className="dropzone-ico"><UploadCloud size={28} /></div>
                  <strong>فایل PDF سامانه اطلاع‌رسانی پرونده را اینجا رها کن یا کلیک کن</strong>
                  <p>پردازش ۱۰۰٪ داخل مرورگر خودت انجام می‌شود و فایل PDF به هیچ سرور خارجی ارسال نمی‌گردد.</p>
                  <span className="button button-outline button-small">انتخاب فایل PDF</span>
                </>
              )}
            </div>
          ) : (
            <div className="adliran-paste-box">
              <Field label="متن کپی‌شده از صفحه «روند کار پرونده» یا داخل PDF">
                <textarea
                  rows="10"
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder="متن کامل روند کار پرونده را از سایت عدلیران (Ctrl+A و Ctrl+C) اینجا جای‌گذاری کن…"
                />
              </Field>
              <div className="form-actions">
                <button type="button" className="button button-primary" onClick={handleParseText}>
                  <Sparkles size={15} /> تحلیل و استخراج خودکار اطلاعات
                </button>
              </div>
            </div>
          )}

          {parseError && (
            <div className="adliran-error">
              <AlertCircle size={16} />
              <span>{parseError}</span>
            </div>
          )}

          <div className="adliran-hints">
            <strong>قابلیت‌های موتور هوشمند عدلیران (نسخه ۱.۳):</strong>
            <ul>
              <li><b>ورود تک‌کلیک از افزونه کروم و اج:</b> بدون نیاز به دانلود فایل PDF، از روی صفحه روند کار عدل ایران مستقیم پرونده را به این پنجره بفرست</li>
              <li><b>تشخیص خودکار مهلت اعتراض با تعطیلات رسمی (ماده ۴۴۴ ق.آ.د.م):</b> شناسایی صدور و ابلاغ رأی بدوی (مهلت ۲۰ روزه تجدیدنظر)، ابلاغ نظریه کارشناسی (مهلت ۷ روزه) و اخطار رفع نقص</li>
              <li><b>پشتیبانی کامل از شعب حروفی و دادسرا/شورا:</b> خوانش دقیق «شعبه پنجم بازپرسی»، «شعبه اول»، «شورای حل اختلاف»، نیابت قضایی و دستور جلب</li>
              <li><b>مدیریت ۴ نقش هم‌زمان:</b> تفکیک چند موکل، چند خوانده، <b>وکیل همکار (تیم ما)</b> و <b>وکیل طرف مقابل</b></li>
            </ul>
          </div>
        </div>
      ) : (
        <form onSubmit={handleCommit} className="adliran-preview">
          <div className="adliran-detected-banner">
            <CheckCircle2 size={20} />
            <div>
              <strong>
                {fromExtension ? 'دریافت مستقیم از افزونه مرورگر · ' : ''}تحلیل موفق: {toPersianDigits(parsed.stats.totalEvents)} رویداد ({toPersianDigits(parsed.stats.milestones)} رویداد کلیدی) استخراج شد
              </strong>
              <small>
                کلاسه: <b dir="ltr">{parsed.caseNumber || '—'}</b> · ردیف فرعی: <b>{toPersianDigits(parsed.subRow || '—')}</b> ·
                ایستگاه فعلی: <b style={{ color: activePhaseObj.color }}>{activePhaseObj.label}</b>
                {parsed.durationDays > 0 ? ` · طول دادرسی: ${toPersianDigits(parsed.durationDays)} روز` : ''}
              </small>
            </div>
            <button type="button" className="button button-ghost button-small" onClick={() => setStep('input')}>
              تغییر فایل
            </button>
          </div>

          {parsed.currentStatusLines.length > 0 && (
            <div className="journey-status-banner">
              <CalendarClock size={16} />
              <div className="journey-status-copy">
                {parsed.currentStatusLines.map((ln, i) => (
                  <span key={i}>{ln}</span>
                ))}
              </div>
            </div>
          )}

          {/* NEW v1.1: Automatic Legal Deadlines Suggestion Panel (Verdict Appeal / Expert Objection / Defect) */}
          {deadlineDrafts.length > 0 && (
            <div className="adliran-deadlines-panel">
              <div className="adliran-deadlines-head">
                <ShieldAlert size={17} />
                <div>
                  <strong>تشخیص هوشمند مهلت‌های قانونی (مواد ۴۴۴ و ۴۴۵ ق.آ.د.م)</strong>
                  <small>تاریخ ابلاغ قابل ویرایش است و در صورت مصادف شدن روز آخر با جمعه یا تعطیل رسمی، خودکار به اولین روز کاری بعد منتقل می‌شود.</small>
                </div>
              </div>

              {deadlineDrafts.map((dl) => (
                <div key={dl.id} className={`dl-suggest-card ${dl.selected ? 'is-checked' : ''} ${dl.alreadyResolved ? 'is-resolved' : ''}`}>
                  <div className="dl-suggest-top">
                    <label className="check-field">
                      <input
                        type="checkbox"
                        checked={dl.selected}
                        onChange={(e) => updateDeadlineDraft(dl.id, { selected: e.target.checked })}
                      />
                      <strong>{dl.promptHeadline}</strong>
                    </label>
                    {dl.alreadyResolved ? (
                      <StatusPill tone="green">قبلاً اقدام / اعتراض ثبت شده</StatusPill>
                    ) : (
                      <StatusPill tone="red">پیشنهاد ثبت در تقویم قرمز</StatusPill>
                    )}
                  </div>

                  {dl.resolvedNote && <small className="dl-resolved-note">{dl.resolvedNote}</small>}

                  <div className="dl-controls-grid">
                    <Field label="تاریخ ابلاغ (مبدأ محاسبه)">
                      <JalaliDateInput
                        value={dl.noticeDateJalali}
                        onChange={(v) => updateDeadlineDraft(dl.id, { noticeDateJalali: v })}
                      />
                    </Field>
                    <Field label="مدت مهلت (روز)">
                      <div className="dl-days-row">
                        {[7, 10, 20, 60].map((dVal) => (
                          <button
                            key={dVal}
                            type="button"
                            className={`dl-day-btn ${Number(dl.days) === dVal ? 'active' : ''}`}
                            onClick={() => updateDeadlineDraft(dl.id, { days: dVal })}
                          >
                            {toPersianDigits(dVal)} روز
                          </button>
                        ))}
                      </div>
                    </Field>
                    <div className="dl-result-box">
                      <small>آخرین روز اقدام قانونی:</small>
                      <strong>{dl.dueDateJalali || '—'}</strong>
                      {dl.shiftedDays > 0 && (
                        <span className="dl-shift-badge">
                          انتقال +{toPersianDigits(dl.shiftedDays)} روز (ماده ۴۴۴: {dl.shiftReasons.map((r) => r.reason).join('، ')})
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Incremental Update Diff Box */}
          {matchedExistingCase && (
            <div className="adliran-sync-box">
              <div className="adliran-sync-head">
                <RefreshCw size={16} />
                <div>
                  <strong>
                    {isNewSubRowForSameCode
                      ? `ردیف فرعی جدید (${toPersianDigits(parsed.subRow)}) برای کلاسه مشترک «${matchedExistingCase.title}» (ردیف ${toPersianDigits(matchedExistingCase.subRow)}) شناسایی شد`
                      : `پرونده در سامانه موجود است: «${matchedExistingCase.title}»`}
                  </strong>
                  {form.syncMode === 'update' && (
                    <small className="adliran-diff-summary">
                      {selectedEvents.length > 0
                        ? `${toPersianDigits(selectedEvents.length)} رویداد جدید آماده افزودن است (${toPersianDigits(duplicateCount)} رویداد قبلی تکراری بوده و مجدداً ثبت نمی‌شود).`
                        : `همه ${toPersianDigits(duplicateCount)} رویداد این فایل قبلاً ثبت شده‌اند؛ با تأیید، فقط وضعیت لحظه‌ای و محور پرونده به‌روزرسانی می‌شود.`}
                    </small>
                  )}
                </div>
              </div>
              <div className="adliran-sync-options">
                <label className="check-pill">
                  <input
                    type="radio"
                    name="syncMode"
                    checked={form.syncMode === 'update'}
                    onChange={() => setForm({ ...form, syncMode: 'update' })}
                  />
                  <span>به‌روزرسانی افزایشی پرونده موجود (حفظ اطلاعات قبلی + افزودن رویدادهای جدید)</span>
                </label>
                {!targetCase && (
                  <label className="check-pill">
                    <input
                      type="radio"
                      name="syncMode"
                      checked={form.syncMode === 'create'}
                      onChange={() => setForm({ ...form, syncMode: 'create' })}
                    />
                    <span>
                      {isNewSubRowForSameCode
                        ? `ثبت به‌عنوان ردیف فرعی جدید (ردیف ${toPersianDigits(parsed.subRow)}) در زنجیره همین کلاسه ۱۶ رقمی`
                        : 'ثبت به‌عنوان پرونده جدید (متصل خودکار در زنجیره کلاسه ۱۶ رقمی)'}
                    </span>
                  </label>
                )}
              </div>
            </div>
          )}

          {/* 4-Role Interactive Party & Counsel Selector */}
          {(parsed.selfLawyerName || allCandidates.length > 0 || parsed.detectedExperts.length > 0) && (
            <div className="adliran-parties-box">
              {parsed.selfLawyerName && (
                <div className="adliran-role-line">
                  <small><Scale size={13} /> وکیل اصلی (مالک رمز):</small>
                  <div className="role-badges">
                    <StatusPill tone="green">{parsed.selfLawyerName}</StatusPill>
                  </div>
                </div>
              )}

              {allCandidates.length > 0 && (
                <div className="party-selector-block">
                  <div className="adliran-parties-header">
                    <div className="role-live-counters">
                      <span className="rc-pill rc-client">موکلین: <b>{toPersianDigits(selectedClients.length)}</b></span>
                      <span className="rc-pill rc-opponent">طرفین مقابل: <b>{toPersianDigits(selectedOpponents.length)}</b></span>
                      <span className="rc-pill rc-cocounsel">وکیل همکار: <b>{toPersianDigits(selectedCoCounsels.length)}</b></span>
                      <span className="rc-pill rc-counsel">وکیل مقابل: <b>{toPersianDigits(selectedOpposingCounsels.length)}</b></span>
                    </div>
                    <div className="party-bulk-actions">
                      <button type="button" className="text-icon" onClick={assignRemainingAsOpponents} title="اختصاص همه نفرات باقی‌مانده به طرف مقابل">
                        <UserPlus size={13} /> بقیه = طرف مقابل
                      </button>
                      <button type="button" className="text-icon" onClick={swapClientsAndOpponents} title="جابه‌جایی موکلین و طرفین مقابل">
                        <ArrowLeftRight size={13} /> جابه‌جایی
                      </button>
                      <button type="button" className="text-icon danger-text" onClick={clearRoleSelections} title="پاک کردن انتخاب‌ها">
                        <Eraser size={13} /> پاک‌سازی
                      </button>
                    </div>
                  </div>

                  <div className="party-cards-grid">
                    {allCandidates.map((name) => {
                      const isClient = selectedClients.includes(name);
                      const isOpponent = selectedOpponents.includes(name);
                      const isCoCounsel = selectedCoCounsels.includes(name);
                      const isOpCounsel = selectedOpposingCounsels.includes(name);
                      const isDetectedLawyer = otherLawyerSet.has(name);
                      const cardState = isClient
                        ? 'role-is-client'
                        : isOpponent
                        ? 'role-is-opponent'
                        : isCoCounsel
                        ? 'role-is-cocounsel'
                        : isOpCounsel
                        ? 'role-is-counsel'
                        : '';
                      return (
                        <div key={name} className={`party-role-card ${cardState}`}>
                          <div className="party-role-name">
                            <span>
                              {name}
                              {isDetectedLawyer && <b className="lawyer-detected-hint">وکیل (اعلام وکالت)</b>}
                            </span>
                            {(isClient || isOpponent || isCoCounsel || isOpCounsel) && (
                              <em className="party-assigned-tag">
                                <Check size={11} />{' '}
                                {isClient ? 'موکل' : isOpponent ? 'طرف مقابل' : isCoCounsel ? 'وکیل همکار' : 'وکیل مقابل'}
                              </em>
                            )}
                          </div>
                          <div className="party-role-btns party-role-btns-4">
                            <button
                              type="button"
                              className={`pr-btn pr-btn-client ${isClient ? 'is-on' : ''}`}
                              onClick={() => togglePersonRole(name, 'client')}
                            >
                              {isClient && <Check size={10} />} موکل
                            </button>
                            <button
                              type="button"
                              className={`pr-btn pr-btn-opponent ${isOpponent ? 'is-on' : ''}`}
                              onClick={() => togglePersonRole(name, 'opponent')}
                            >
                              {isOpponent && <Check size={10} />} طرف مقابل
                            </button>
                            <button
                              type="button"
                              className={`pr-btn pr-btn-cocounsel ${isCoCounsel ? 'is-on' : ''}`}
                              onClick={() => togglePersonRole(name, 'coCounsel')}
                            >
                              {isCoCounsel && <Check size={10} />} وکیل همکار
                            </button>
                            <button
                              type="button"
                              className={`pr-btn pr-btn-counsel ${isOpCounsel ? 'is-on' : ''}`}
                              onClick={() => togglePersonRole(name, 'opposingCounsel')}
                            >
                              {isOpCounsel && <Check size={10} />} وکیل مقابل
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {parsed.detectedExperts.length > 0 && (
                <small className="muted">
                  کارشناسان رسمی پرونده (مستقل از اصحاب دعوا): <b>{parsed.detectedExperts.join(' ، ')}</b>
                </small>
              )}
            </div>
          )}

          {/* Core Editable Fields */}
          <div className="form-grid">
            <Field label="عنوان / خواسته پرونده *" full>
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            </Field>
            <Field label={`موکل / موکلین * (${toPersianDigits(splitPartyNames(form.clientName).length)} نفر)`} hint="در صورت تعدد موکل، نام‌ها را با «،» جدا کن.">
              <input
                value={form.clientName}
                onChange={(e) => {
                  const v = e.target.value;
                  setForm({ ...form, clientName: v });
                  setSelectedClients(splitPartyNames(v));
                }}
                required
              />
            </Field>
            <Field label="سمت موکل">
              <select value={form.clientRole} onChange={(e) => setForm({ ...form, clientRole: e.target.value })}>
                {CLIENT_ROLES.map((r) => <option key={r}>{r}</option>)}
              </select>
            </Field>
            <Field label={`طرف مقابل / خواندگان (${toPersianDigits(splitPartyNames(form.opponentName).length)} نفر)`} hint="می‌توانی چند خوانده را با «،» وارد یا از کارت‌های بالا انتخاب کنی." full>
              <textarea
                rows={splitPartyNames(form.opponentName).length > 3 ? 3 : 2}
                value={form.opponentName}
                onChange={(e) => {
                  const v = e.target.value;
                  setForm({ ...form, opponentName: v });
                  setSelectedOpponents(splitPartyNames(v));
                }}
              />
            </Field>
            <Field label="وکیل همکار (تیم ما)">
              <input
                value={form.coCounselName}
                onChange={(e) => {
                  const v = e.target.value;
                  setForm({ ...form, coCounselName: v });
                  setSelectedCoCounsels(splitPartyNames(v));
                }}
                placeholder="در صورت همکاری با وکیل دیگر"
              />
            </Field>
            <Field label="وکیل طرف مقابل">
              <input
                value={form.opposingCounsel}
                onChange={(e) => {
                  const v = e.target.value;
                  setForm({ ...form, opposingCounsel: v });
                  setSelectedOpposingCounsels(splitPartyNames(v));
                }}
                placeholder="در صورت وجود"
              />
            </Field>
            <Field label="موضوع پرونده">
              <select
                value={form.category}
                onChange={(e) => {
                  const nextCat = e.target.value;
                  setForm({
                    ...form,
                    category: nextCat,
                    currentPhase: normalizePhaseId(form.currentPhase, nextCat)
                  });
                }}
              >
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="مرجع رسیدگی و شعبه">
              <input value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} />
            </Field>
            <Field label="موقعیت فعلی روی محور گرافیکی">
              <select value={form.currentPhase} onChange={(e) => setForm({ ...form, currentPhase: e.target.value })}>
                {phaseTrack.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </Field>
            <Field label="مرحله دادرسی">
              <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })}>
                {CASE_STAGES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="شماره بایگانی">
              <input dir="ltr" value={form.archiveNumber} onChange={(e) => setForm({ ...form, archiveNumber: e.target.value })} />
            </Field>
          </div>

          <div className="adliran-events-box">
            <div className="adliran-events-head">
              <div>
                <strong>
                  <Layers size={15} className="inline-ico" />
                  {form.syncMode === 'update'
                    ? `رویدادهای جدید برای افزودن (${toPersianDigits(selectedEvents.length)} مورد)`
                    : `رویدادهای آماده ثبت (${toPersianDigits(selectedEvents.length)} مورد)`}
                </strong>
                <small>
                  کارشناسی: {toPersianDigits(parsed.stats.expertOrders)} · لوایح: {toPersianDigits(parsed.stats.briefs)} ·
                  دستورات: {toPersianDigits(parsed.stats.orders)} · اوقات: {toPersianDigits(parsed.stats.scheduleChanges)} ·
                  ابلاغیه‌ها: {toPersianDigits(parsed.stats.notifications)}
                </small>
              </div>
              <div className="view-switch">
                <button
                  type="button"
                  className={form.importScope === 'milestones' ? 'active' : ''}
                  onClick={() => setForm({ ...form, importScope: 'milestones' })}
                >
                  کلیدی ({toPersianDigits(parsed.stats.milestones)})
                </button>
                <button
                  type="button"
                  className={form.importScope === 'all' ? 'active' : ''}
                  onClick={() => setForm({ ...form, importScope: 'all' })}
                >
                  همه ({toPersianDigits(parsed.stats.totalEvents)})
                </button>
              </div>
            </div>

            {selectedEvents.length > 0 ? (
              <div className="adliran-events-scroll">
                {[...selectedEvents].reverse().slice(0, 30).map((ev) => (
                  <div className="adliran-ev-row" key={ev.adliranKey}>
                    <span className="adliran-ev-seq">#{toPersianDigits(ev.seq)}</span>
                    <StatusPill tone={ev.type.includes('کارشناس') ? 'gold' : ev.type.includes('لایحه') || ev.type.includes('تأمین') ? 'green' : ev.type.includes('رسیدگی') || ev.type.includes('نقص') || ev.type.includes('رأی') ? 'red' : 'blue'}>
                      {ev.type}
                    </StatusPill>
                    <span className="adliran-ev-title">{ev.title}</span>
                    <time>{formatDate(ev.occurredOn)}</time>
                  </div>
                ))}
                {selectedEvents.length > 30 && (
                  <div className="adliran-ev-more">
                    و {toPersianDigits(selectedEvents.length - 30)} رویداد دیگر…
                  </div>
                )}
              </div>
            ) : (
              <div className="adliran-ev-more">
                رویداد جدیدی نسبت به سوابق موجود در این پرونده یافت نشد؛ وضعیت پرونده و وقت رسیدگی/نظارت در صورت تغییر به‌روزرسانی می‌شود.
              </div>
            )}
          </div>

          {(parsed.nextSupervisionJalali || parsed.nextHearingJalali) && (
            <label className="check-field">
              <input
                type="checkbox"
                checked={form.createNextTask}
                onChange={(e) => setForm({ ...form, createNextTask: e.target.checked })}
              />
              <span>
                ساخت خودکار اقدام/یادآور برای{' '}
                <b>
                  {parsed.nextHearingJalali
                    ? `جلسه رسیدگی ${toPersianDigits(parsed.nextHearingJalali)}${parsed.nextHearingTime ? ` ساعت ${toPersianDigits(parsed.nextHearingTime)}` : ''}`
                    : `وقت نظارت ${toPersianDigits(parsed.nextSupervisionJalali)}`}
                </b>
              </span>
            </label>
          )}

          {parseError && (
            <div className="adliran-error">
              <AlertCircle size={16} />
              <span>{parseError}</span>
            </div>
          )}

          <div className="form-actions">
            <button type="button" className="button button-ghost" onClick={onClose}>انصراف</button>
            <button type="submit" className="button button-primary" disabled={saving}>
              {saving ? <span className="spinner" /> : <Check size={16} />}
              {form.syncMode === 'update'
                ? selectedEvents.length > 0
                  ? `به‌روزرسانی پرونده و افزودن ${toPersianDigits(selectedEvents.length)} رویداد`
                  : 'به‌روزرسانی وضعیت پرونده'
                : `ساخت پرونده با ${toPersianDigits(selectedEvents.length)} رویداد`}
              {activeDeadlinesCount > 0 ? ` + ${toPersianDigits(activeDeadlinesCount)} مهلت قانونی` : ''}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
