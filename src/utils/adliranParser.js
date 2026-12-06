import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  calculateLegalDeadline, daysUntil, formatDate, jalaliToISO, todayISO,
  toEnglishDigits, toPersianDigits
} from '../dateUtils';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

// Dual-track authentic Iranian judicial journey phases (7 stations each)
export const CIVIL_PHASES = [
  { id: 'registered', label: 'ثبت و ارجاع', short: 'ثبت', color: '#3b6ea5' },
  { id: 'scheduled', label: 'تعیین وقت و ابلاغ', short: 'وقت و ابلاغ', color: '#2563eb' },
  { id: 'hearing', label: 'جریان رسیدگی', short: 'رسیدگی', color: '#c49a4c' },
  { id: 'verdict', label: 'صدور رأی بدوی', short: 'رأی بدوی', color: '#7a59b0' },
  { id: 'appeal', label: 'مرحله اعتراض', short: 'اعتراض', color: '#be4b46' },
  { id: 'execution', label: 'قطعیت و اجرا', short: 'اجرا', color: '#0f766e' },
  { id: 'closed', label: 'مختومه', short: 'مختومه', color: '#2d7d5f' }
];

export const CRIMINAL_PHASES = [
  { id: 'registered', label: 'ثبت شکواییه و ارجاع', short: 'شکواییه', color: '#3b6ea5' },
  { id: 'prosecutor', label: 'تحقیقات دادسرا', short: 'دادسرا', color: '#d97706' },
  { id: 'indictment', label: 'قرار نهایی / کیفرخواست', short: 'کیفرخواست', color: '#c49a4c' },
  { id: 'hearing', label: 'رسیدگی دادگاه کیفری', short: 'دادگاه', color: '#2563eb' },
  { id: 'verdict', label: 'صدور رأی بدوی', short: 'رأی بدوی', color: '#7a59b0' },
  { id: 'appeal', label: 'تجدیدنظر / فرجام', short: 'اعتراض', color: '#be4b46' },
  { id: 'closed', label: 'اجرا / مختومه', short: 'اجرا/ختم', color: '#2d7d5f' }
];

// Unified office-wide analytics stations
export const CASE_PHASES = [
  { id: 'registered', label: 'ثبت و ارجاع', short: 'ثبت', color: '#3b6ea5' },
  { id: 'prosecutor', label: 'تحقیقات دادسرا', short: 'دادسرا', color: '#d97706' },
  { id: 'scheduled', label: 'تعیین وقت و ابلاغ', short: 'وقت و ابلاغ', color: '#2563eb' },
  { id: 'hearing', label: 'جریان رسیدگی / کارشناسی', short: 'رسیدگی', color: '#c49a4c' },
  { id: 'verdict', label: 'صدور رأی بدوی', short: 'رأی بدوی', color: '#7a59b0' },
  { id: 'appeal', label: 'مرحله اعتراض', short: 'اعتراض', color: '#be4b46' },
  { id: 'execution', label: 'قطعیت و اجرا', short: 'اجرا', color: '#0f766e' },
  { id: 'closed', label: 'مختومه', short: 'مختومه', color: '#2d7d5f' }
];

const PERSIAN_ORDINALS = '(?:\\d+|اول|یکم|دوم|سوم|چهارم|پنجم|ششم|هفتم|هشتم|نهم|دهم|یازدهم|دوازدهم|سیزدهم|چهاردهم|پانزدهم|شانزدهم|هفدهم|هجدهم|نوزدهم|بیستم|بیست\\s+و\\s+یکم|بیست\\s+و\\s+دوم|بیست\\s+و\\s+سوم|بیست\\s+و\\s+چهارم|بیست\\s+و\\s+پنجم)';
const BRANCH_PHRASE_RX = new RegExp(`(?:به|در)\\s+(شعبه\\s+${PERSIAN_ORDINALS}[^،.\\n]+?)(?=\\s+(?:ارجاع|ثبت\\s+گردید|در\\s+تاریخ|به\\s+تاریخ)|$)`);

export function isCriminalCategory(category = '') {
  return String(category || '').trim() === 'کیفری';
}

export function getCasePhases(category = '') {
  return isCriminalCategory(category) ? CRIMINAL_PHASES : CIVIL_PHASES;
}

export function normalizePhaseId(phaseId, category = '') {
  const isCrim = isCriminalCategory(category);
  const track = getCasePhases(category);
  if (track.some((p) => p.id === phaseId)) return phaseId;
  const map = {
    service: isCrim ? 'prosecutor' : 'scheduled',
    expert: 'hearing',
    supervision: isCrim ? 'prosecutor' : 'hearing',
    indictment: isCrim ? 'indictment' : 'hearing',
    prosecutor: isCrim ? 'prosecutor' : 'hearing',
    scheduled: isCrim ? 'hearing' : 'scheduled',
    execution: isCrim ? 'closed' : 'execution'
  };
  return map[phaseId] || track[0].id;
}

function repairPresentationSpacing(text = '') {
  let out = String(text ?? '');
  const presRx = /([\uFB50-\uFDFF\uFE70-\uFEFC])\s+([\uFB50-\uFDFF\uFE70-\uFEFC])/g;
  if (/([\uFB50-\uFDFF\uFE70-\uFEFC] ){4,}/.test(out)) {
    let prev = '';
    while (out !== prev) {
      prev = out;
      out = out.replace(presRx, '$1$2');
    }
  }
  return out;
}

export function normalizePersian(raw = '') {
  const repaired = repairPresentationSpacing(raw);
  return toEnglishDigits(repaired.normalize('NFKC'))
    .replace(/[يیى]/g, 'ی')
    .replace(/[كک]/g, 'ک')
    .replace(/[ةۀھ]/g, 'ه')
    .replace(/االله/g, 'الله')
    .replace(/\u200c/g, ' ')
    .replace(/\u200f|\u200e|\ufeff/g, '')
    .replace(/([آ-ی])(\d)/g, '$1 $2')
    .replace(/(\d)([آ-ی])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanPersonName(raw = '') {
  return normalizePersian(raw)
    .replace(/[«»\u0022\u0027:،.()]/g, ' ')
    .replace(/^(آقای|خانم|دکتر|مهندس|وکیل|کارشناس)\s+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function nameKey(name = '') {
  return cleanPersonName(name).replace(/\s+/g, '');
}

function isInstitutionOrNonPerson(name = '') {
  return /(?:دادسرا|رییس دادسرا|رئیس دادسرا|دادستان|دادگاه|شعبه|شورای حل|کلانتری|منطقه مخابراتی|ثبت احوال|ثبت اسناد|واحد قضایی|واحد قضائی|شخص پرونده|پلیس|آگاهی|اداره کل|شهرداری|بانک مرکزی|قوه قضائیه)/.test(name);
}

function isValidPersonName(name = '') {
  if (!name || name.length < 4 || name.length > 48) return false;
  if (/\d/.test(name)) return false;
  if (isInstitutionOrNonPerson(name)) return false;
  if (/^(در تاریخ|به تاریخ|شعبه|دفتر|موضوع|پرونده|ابلاغ|کارشناس|مربوط|با توجه|طبق|جهت|توسط|اعلام|تقدیم|شما|دادگاه|دادسرا|خواسته|اتهام)/.test(name)) {
    return false;
  }
  return true;
}

function buildRtlLine(rawRuns) {
  const sorted = [...rawRuns].sort((a, b) => b.mid - a.mid);
  let out = '';
  let prev = null;
  let pendingSpace = false;

  for (const run of sorted) {
    if (run.isSpace) {
      pendingSpace = true;
      continue;
    }
    if (!prev) {
      out = run.str;
      prev = run;
      pendingSpace = false;
      continue;
    }

    const gap = prev.left - run.right;
    const refSize = Math.max(prev.fontSize, run.fontSize, 10);
    const endsWithSpace = /\s$/.test(out);
    const startsWithSpace = /^\s/.test(run.str);
    const isScriptBoundary =
      (/[آ-ی]$/.test(out) && /^[\dA-Za-z]/.test(run.str)) ||
      (/[\dA-Za-z]$/.test(out) && /^[آ-ی]/.test(run.str));

    const needsSpace =
      !endsWithSpace &&
      !startsWithSpace &&
      (pendingSpace || gap > refSize * 0.22 || isScriptBoundary);

    out += (needsSpace ? ' ' : '') + run.str;
    prev = run;
    pendingSpace = false;
  }

  return normalizePersian(out);
}

export async function extractTextFromAdliranPdf(file) {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const allLines = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const grouped = new Map();

    for (const item of content.items) {
      if (!item || typeof item.str !== 'string' || item.str.length === 0) continue;
      const x = item.transform?.[4] ?? 0;
      const y = item.transform?.[5] ?? 0;
      const fontSize = Math.hypot(item.transform?.[0] ?? 12, item.transform?.[1] ?? 0) || 12;
      const isSpace = item.str.trim() === '';
      const rawWidth = Math.abs(item.width ?? 0);
      const width = rawWidth > 0 ? rawWidth : isSpace ? fontSize * 0.3 : item.str.length * fontSize * 0.42;
      const ry = Math.round(y / 3) * 3;

      if (!grouped.has(ry)) grouped.set(ry, []);
      grouped.get(ry).push({
        str: item.str,
        isSpace,
        left: x,
        right: x + width,
        mid: x + width / 2,
        fontSize
      });
    }

    const sortedYs = [...grouped.keys()].sort((a, b) => b - a);
    for (const ry of sortedYs) {
      const line = buildRtlLine(grouped.get(ry));
      if (!line) continue;
      if (/^\d{1,2}\/\d{1,2}\/\d{2,4},\s*\d{1,2}:\d{2}/.test(line)) continue;
      if (line.includes('resultcase.adliran.ir') || line.includes('adliran.ir/Reports')) continue;
      if (/^سامانه اطلاع رسانی پرونده(\s*\d+)?$/.test(line)) continue;
      if (/^پایانه رسمی قوه قضائیه/.test(line)) continue;
      if (/^\d+\s*\/\s*\d+$/.test(line)) continue;
      allLines.push(line);
    }
  }

  return allLines.join('\n');
}

function isProvisionalOrderText(text = '') {
  return /قرار تامین خواسته|قرار تأمین خواسته|دستور موقت|قرار کارشناسی|قرار ارجاع به کارشناس|قرار تامین دلیل|قرار تأمین دلیل|قرار نیابت/.test(text);
}

function isSubstantiveVerdictText(text = '') {
  if (isProvisionalOrderText(text)) return false;
  if (/ابلاغیه.*جهت ابلاغ دادنامه/.test(text)) return false;
  return /(?:به موجب دادنامه شماره\s+\d+.*?(?:رای|رأی)\s+صادر\s+شد)|صدور حکم|حکم.*صادر|محکومیت|برائت|رد دعو[یا]|قرار عدم استماع|قرار رد دعو[یا]|قرار منع تعقیب|قرار موقوفی تعقیب|قرار جلب به دادرسی|کیفرخواست/.test(text);
}

function classifyAdliranEvent(text) {
  if (/پرونده (?:کلاسه|با علت طرح).*(?:ثبت گردید|ارجاع)/.test(text)) {
    if (/تجدید\s*نظر/.test(text)) return { type: 'ارجاع به تجدیدنظر', isMilestone: true };
    if (/نیابت قضایی/.test(text)) return { type: 'نیابت قضایی', isMilestone: true };
    return { type: 'ثبت دادخواست یا شکواییه', isMilestone: true };
  }
  if (/اعتراض نسبت به تصمیم نهایی/.test(text)) {
    return { type: 'ثبت تجدیدنظرخواهی / اعتراض', isMilestone: true };
  }
  if (/قرار تامین خواسته|قرار تأمین خواسته/.test(text) && /صادر شد|صادر گردید/.test(text)) {
    return { type: 'توقیف اموال / تأمین خواسته', isMilestone: true };
  }
  if (/دستور موقت/.test(text) && /صادر شد|صادر گردید/.test(text)) {
    return { type: 'توقیف اموال / تأمین خواسته', isMilestone: true };
  }
  if (/قرار نیابت قضایی/.test(text)) {
    return { type: 'نیابت قضایی', isMilestone: true };
  }
  if (/قرار کارشناسی.*صادر/.test(text)) {
    return { type: 'تعیین کارشناس', isMilestone: true };
  }
  if (/(?:تسلیم|تقدیم)\s+نظریه کارشناسی|نظریه کارشناسی.*واصل/.test(text)) {
    return { type: 'ابلاغ نظریه کارشناسی', isMilestone: true };
  }
  if (/جهت رفع نقص|اخطار رفع نقص/.test(text)) {
    return { type: 'اخطار رفع نقص', isMilestone: true };
  }
  if (/اجرائیه|اجراییه/.test(text)) {
    return { type: 'صدور اجرائیه', isMilestone: true };
  }
  if (isSubstantiveVerdictText(text)) {
    if (/قرار منع تعقیب|قرار موقوفی|قرار جلب به دادرسی|کیفرخواست/.test(text)) {
      return { type: 'ابلاغ قرار', isMilestone: true };
    }
    return { type: 'ابلاغ رأی', isMilestone: true };
  }
  if (/نامه صادره|نامه وارده/.test(text)) {
    const isArrest = /جلب متهم/.test(text);
    return { type: isArrest ? 'دستور قضایی' : 'استعلام / نامه قضایی', isMilestone: true };
  }
  if (/لایحه به شماره/.test(text)) {
    return { type: 'ثبت لایحه', isMilestone: true };
  }
  if (/وقت رسیدگی.*(تعیین|تجدید|تغییر)/.test(text) || /جهت حضور.*برای رسیدگی صادر شد/.test(text)) {
    return { type: 'تعیین وقت رسیدگی', isMilestone: true };
  }
  if (/احضار متهم|تغییر کارشناس|تخلف کارشناس|اخطار به کارشناس|صدور معرفی نامه|پرداخت دستمزد کارشناس|ابطال وقت رسیدگی/.test(text)) {
    return { type: 'دستور قضایی', isMilestone: true };
  }
  if (/دستور قضایی/.test(text)) {
    const isRoutineForward = /جهت صدور دستور به حضور ارسال/.test(text);
    return { type: 'دستور قضایی', isMilestone: !isRoutineForward };
  }
  if (/وقت نظارت/.test(text)) {
    const isCancelled = /باطل شد/.test(text);
    return { type: 'وقت نظارت', isMilestone: !isCancelled };
  }
  if (/ابلاغیه/.test(text)) {
    const isImportantNotice = /جهت حضور|جهت ابلاغ دادنامه|جهت رفع نقص/.test(text);
    return { type: isImportantNotice ? 'ابلاغیه حضور / کارشناسی' : 'ابلاغیه ثنا', isMilestone: isImportantNotice };
  }
  return { type: 'سایر رویدادها', isMilestone: false };
}

function buildEventSummary(text, type) {
  if (type === 'ثبت دادخواست یا شکواییه' || type === 'ارجاع به تجدیدنظر') {
    if (/مجددا ثبت گردید/.test(text)) return 'بازگشت و ثبت مجدد پرونده در شعبه بدوی';
    const branchM = text.match(BRANCH_PHRASE_RX);
    if (type === 'ارجاع به تجدیدنظر') {
      return branchM ? `ثبت تجدیدنظرخواهی در ${branchM[1].trim()}` : 'ارجاع پرونده به دادگاه تجدیدنظر';
    }
    return branchM ? `ثبت و ارجاع به ${branchM[1].trim()}` : 'ثبت اولیه و ارجاع پرونده به شعبه';
  }
  if (type === 'ثبت تجدیدنظرخواهی / اعتراض') {
    const whoM = text.match(/از طرف\s+([آ-ی\s]{4,45}?)\s+واصل/);
    return whoM ? `ثبت اعتراض به تصمیم نهایی (${cleanPersonName(whoM[1])})` : 'ثبت اعتراض نسبت به تصمیم نهایی';
  }
  if (type === 'ابلاغ رأی') {
    const dnM = text.match(/دادنامه شماره\s+(\d+)/);
    return dnM ? `صدور رأی (دادنامه شماره ${toPersianDigits(dnM[1])})` : 'صدور رأی دادگاه';
  }
  if (type === 'نیابت قضایی') {
    const branchM = text.match(BRANCH_PHRASE_RX);
    return branchM ? `نیابت قضایی در ${branchM[1].trim()}` : 'صدور قرار نیابت قضایی';
  }
  if (type === 'استعلام / نامه قضایی') {
    const subjM = text.match(/با موضوع\s+[«"]?(.+?)[»"]?\s+(?:و گیرنده|در تاریخ|ثبت)/);
    const recvM = text.match(/گیرنده\s+[«"]?(.+?)[»"]?\s+ثبت/);
    if (subjM && recvM) return `نامه/استعلام: ${subjM[1].trim().slice(0, 48)} ← ${recvM[1].trim().slice(0, 36)}`;
    if (subjM) return `نامه/استعلام: ${subjM[1].trim().slice(0, 68)}`;
    return 'ثبت نامه / استعلام قضایی';
  }
  if (type === 'توقیف اموال / تأمین خواسته') {
    const dnM = text.match(/دادنامه شماره\s+(\d+)/);
    return dnM ? `صدور قرار تأمین خواسته (دادنامه ${toPersianDigits(dnM[1])})` : 'صدور قرار تأمین خواسته / دستور موقت';
  }
  if (type === 'اخطار رفع نقص') {
    const daysM = text.match(/ظرف مدت\s+(\d+)\s+روز/);
    return daysM ? `اخطار رفع نقص (مهلت ${toPersianDigits(daysM[1])} روز)` : 'صدور اخطار رفع نقص';
  }
  if (type === 'تعیین کارشناس') {
    const execM = text.match(/مجری قرار\s*:?\s*([آ-ی\s]{4,45}?)(?:\s*[:،.\-]|(?:\s+مهلت)|$)/);
    const feeM = text.match(/مبلغ حق الزحمه\s*:?\s*([\d,]+)\s*ریال/);
    const parts = ['صدور قرار کارشناسی'];
    if (execM && isValidPersonName(cleanPersonName(execM[1]))) parts.push(`کارشناس: ${cleanPersonName(execM[1])}`);
    if (feeM && feeM[1] !== '1') parts.push(`حق‌الزحمه: ${toPersianDigits(feeM[1])} ریال`);
    return parts.join(' · ');
  }
  if (type === 'ثبت لایحه' || type === 'ابلاغ نظریه کارشناسی') {
    const subjM = text.match(/موضوع\s+(.+?)\s+در تاریخ/);
    const fromM =
      text.match(/»\s*([آ-ی\s]{3,45}?)\s*«/) ||
      text.match(/از طرف\s+([آ-ی\s]{3,45}?)\s+(?:با موضوع|موضوع|«)/);
    const subj = subjM ? subjM[1].replace(/^از طرف\s*/, '').trim() : 'لایحه ثبت‌شده';
    const from = fromM ? cleanPersonName(fromM[1]) : '';
    return from ? `لایحه: ${subj} (${from})` : `لایحه: ${subj}`;
  }
  if (type === 'تعیین وقت رسیدگی') {
    const dateM = text.match(/(?:برای|به|در|مورخ)\s+(?:(?:شنبه|یکشنبه|دوشنبه|سه\s*شنبه|چهارشنبه|پنج\s*شنبه|جمعه)\s+مورخ\s+|تاریخ\s+)?(\d{4}\/\d{2}\/\d{2})(?:\s+(?:راس\s+)?ساعت\s+(\d{2}:\d{2}))?/);
    if (dateM) {
      return `تعیین وقت رسیدگی برای ${toPersianDigits(dateM[1])}${dateM[2] ? ` ساعت ${toPersianDigits(dateM[2])}` : ''}`;
    }
    return 'تعیین / تجدید وقت رسیدگی';
  }
  if (type === 'وقت نظارت') {
    if (/باطل شد/.test(text)) {
      const dm = text.match(/مورخ\s+(\d{4}\/\d{2}\/\d{2})/);
      return dm ? `ابطال وقت نظارت ${toPersianDigits(dm[1])}` : 'ابطال وقت نظارت';
    }
    const nextM = text.match(/برای تاریخ\s+(\d{4}\/\d{2}\/\d{2})/) || text.match(/به تاریخ\s+(\d{4}\/\d{2}\/\d{2})/);
    const reasonM = text.match(/به لحاظ\s+(.+?)\s+تجدید/);
    const reason = reasonM ? ` (${reasonM[1].trim().slice(0, 42)})` : '';
    return nextM ? `وقت نظارت برای ${toPersianDigits(nextM[1])}${reason}` : 'تعیین / تجدید وقت نظارت';
  }
  if (type === 'دستور قضایی') {
    if (/جلب متهم/.test(text)) return 'صدور دستور اجرای جلب متهم';
    const bodyM = text.match(/دستور قضایی مبنی بر\s+(.+?)\s+در تاریخ/);
    if (bodyM) {
      const clean = bodyM[1].trim();
      return `دستور قضایی: ${clean.length > 78 ? `${clean.slice(0, 78)}…` : clean}`;
    }
    return 'صدور دستور قضایی';
  }
  if (type === 'ابلاغیه حضور / کارشناسی') {
    if (/جهت ابلاغ دادنامه/.test(text)) {
      const dnM = text.match(/دادنامه شماره\s+(\d+)/);
      return dnM ? `ابلاغیه دادنامه شماره ${toPersianDigits(dnM[1])}` : 'ابلاغیه دادنامه';
    }
    const whoM = text.match(/جهت حضور\s+(.+?)\s+(?:ظرف|در تاریخ)/);
    const daysM = text.match(/ظرف مدت\s+(\d+)\s+روز/);
    if (whoM) {
      const shortWho = whoM[1].length > 42 ? `${whoM[1].slice(0, 42)}…` : whoM[1].trim();
      return `ابلاغیه حضور ${shortWho}${daysM ? ` (مهلت ${toPersianDigits(daysM[1])} روز)` : ''}`;
    }
    return 'صدور ابلاغیه حضور';
  }
  if (type === 'ابلاغیه ثنا') {
    const whoM = text.match(/مربوط به\s+([آ-ی\s]{3,45}?)\s+در تاریخ/);
    return whoM ? `ابلاغیه ثنا به ${cleanPersonName(whoM[1])}` : 'ابلاغ و اعاده ابلاغیه به دفتر شعبه';
  }
  return text.length > 85 ? `${text.slice(0, 85)}…` : text;
}

function extractPrimaryDate(text) {
  const patterns = [
    /^در تاریخ\s+(\d{4}\/\d{2}\/\d{2})/,
    /(?:به|در)\s+تاریخ\s+(\d{4}\/\d{2}\/\d{2})\s+(?:مجددا\s+)?ثبت گردید/,
    /در تاریخ\s+(\d{4}\/\d{2}\/\d{2})\s+(?:صادر|واصل|ابلاغ)/,
    /مورخ\s+(\d{4}\/\d{2}\/\d{2})/,
    /(\d{4}\/\d{2}\/\d{2})/
  ];
  for (const rx of patterns) {
    const m = text.match(rx);
    if (m && jalaliToISO(m[1])) return m[1];
  }
  return '';
}

function inferCategory(branch, title, raw, regEntryText = '') {
  const branchAndTitle = `${branch} ${title}`;
  // 1. Explicit Family Court or Family claims
  if (/دادگاه خانواده|خانواده|مهریه|نفقه|طلاق|حضانت|تمکین|اجرت المثل ایام زوجیت/.test(`${branchAndTitle} ${regEntryText}`)) {
    return 'خانواده';
  }
  // 2. Dispute Resolution Council (شورای حل اختلاف) — prioritize civil claim title over Article 15 boilerplate
  if (/شورای حل اختلاف/.test(branchAndTitle)) {
    if (/تایید فسخ|تأیید فسخ|تخلیه|اجور معوقه|اجرت المثل|مطالبه وجه|تامین خواسته|خسارات دادرسی/.test(title)) {
      return 'حقوقی';
    }
  }
  // 3. Explicit Criminal Courts / Prosecutor / Criminal Charges
  if (/دادگاه کیفری|دادسرا|بازپرسی|دادیاری|اتهامات|اتهام\s+|خیانت در امانت|فروش مال غیر|انتقال مال غیر|کلاهبرداری|جعل|سرقت|تحقیقات مقدماتی/.test(`${branchAndTitle} ${regEntryText}`)) {
    return 'کیفری';
  }
  // 4. Registry / Commercial / Administrative
  if (/اجرای ثبت|ثبت اسناد|افراز|تعدیل/.test(branchAndTitle)) return 'ثبتی';
  if (/تجاری|ورشکستگی|شرکت سهامی|برات|سفته|چک صیادی/.test(branchAndTitle)) return 'حقوقی';
  if (/دیوان عدالت|گمرک|تعزیرات|مالیاتی/.test(`${branchAndTitle} ${raw}`)) return 'اداری و گمرکی';
  return 'حقوقی';
}

function inferStage(raw, logEntries = []) {
  if (/مختومه|بایگانی راکد/.test(raw)) return 'مختومه';
  if (/اجرای احکام/.test(raw)) return 'اجرای احکام';
  if (/اجرای ثبت/.test(raw)) return 'اجرای ثبت';
  if (/اعاده دادرسی/.test(raw)) return 'اعاده دادرسی';
  if (/فرجام/.test(raw)) return 'فرجام';

  // Chronological check: if returned to بدوی after تجدیدنظر (like 2.pdf band 36), stage is بدوی!
  let latestStage = 'بدوی';
  for (const e of logEntries) {
    if (/علت طرح رسیدگی به تجدید\s*نظر/.test(e.text)) latestStage = 'تجدیدنظر';
    if (/علت طرح رسیدگی بدوی.*مجددا ثبت گردید/.test(e.text)) latestStage = 'بدوی';
  }
  if (latestStage !== 'بدوی') return latestStage;
  if (/تجدیدنظر|تجدید نظر/.test(raw) && !/مجددا ثبت گردید/.test(raw)) return 'تجدیدنظر';
  return 'بدوی';
}

/**
 * Extracts active procedural side-badges displayed beneath the graphical journey axis.
 */
export function extractProceduralBadges(caseItem, events = [], tasks = []) {
  const badges = [];
  const fullEvText = events.map((e) => `${e.type || ''} ${e.title || ''} ${e.description || ''}`).join(' ');
  const statusNote = caseItem?.currentStatusNote || '';

  if (/قرار تامین خواسته|قرار تأمین خواسته/.test(fullEvText)) {
    badges.push({ id: 'tamin', label: 'قرار تأمین خواسته صادر شد', tone: 'green' });
  }
  if (/دستور موقت.*صادر/.test(fullEvText)) {
    badges.push({ id: 'movaghat', label: 'دستور موقت صادر شد', tone: 'green' });
  }
  if (/دستور اجرای جلب متهم|جلب متهم/.test(fullEvText)) {
    badges.push({ id: 'arrest', label: 'دستور جلب متهم صادر شد', tone: 'red' });
  }
  if (/نیابت قضایی|درخواست نیابت/.test(fullEvText)) {
    badges.push({ id: 'deputy', label: 'نیابت قضایی', tone: 'blue' });
  }
  if (/نظریه داوری/.test(fullEvText)) {
    badges.push({ id: 'arbitration', label: 'مرحله داوری', tone: 'gold' });
  }
  if (/مجددا ثبت گردید/.test(fullEvText) && /تجدید\s*نظر/.test(fullEvText)) {
    badges.push({ id: 'returned-appeal', label: 'بازگشت از تجدیدنظر به بدوی', tone: 'gold' });
  }
  if (/قرار کارشناسی|نظریه کارشناسی/.test(fullEvText)) {
    const submitted = /(?:تسلیم|تقدیم)\s+نظریه کارشناسی|نظریه کارشناسی.*واصل/.test(fullEvText);
    badges.push({
      id: 'expert',
      label: submitted ? 'نظریه کارشناسی واصل شده' : 'در مرحله کارشناسی',
      tone: 'gold'
    });
  }

  const hasHearingScheduled =
    Boolean(caseItem?.nextHearingDate) ||
    /مقید به وقت رسیدگی/.test(statusNote) ||
    tasks.some((t) => t.taskType === 'جلسه' && t.status !== 'انجام‌شده');
  if (/رفع نقص/.test(fullEvText) && !hasHearingScheduled) {
    badges.push({ id: 'defect', label: 'اخطار رفع نقص', tone: 'red' });
  }

  const activeHearingTask = tasks
    .filter((t) => t.taskType === 'جلسه' && t.status !== 'انجام‌شده' && t.dueDate)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  const hearingIso = caseItem?.nextHearingDate || activeHearingTask?.dueDate || '';
  const hearingTime = caseItem?.nextHearingTime || activeHearingTask?.sessionTime || '';
  if (hearingIso) {
    badges.push({
      id: 'hearing-date',
      label: `وقت رسیدگی: ${formatDate(hearingIso)}${hearingTime ? ` ساعت ${toPersianDigits(hearingTime)}` : ''}`,
      tone: 'blue'
    });
  } else if (caseItem?.nextSupervisionDate) {
    badges.push({
      id: 'supervision-date',
      label: `وقت نظارت: ${formatDate(caseItem.nextSupervisionDate)}`,
      tone: 'gold'
    });
  }

  return badges;
}

export function inferCasePhase(caseItem, events = [], tasks = []) {
  const category = caseItem?.category || 'حقوقی';
  const isCrim = isCriminalCategory(category);

  if (caseItem?.currentPhase) {
    return normalizePhaseId(caseItem.currentPhase, category);
  }

  const stage = caseItem?.stage || 'بدوی';
  if (caseItem?.status === 'مختومه' || stage === 'مختومه') return 'closed';
  if (stage === 'اجرای احکام' || stage === 'اجرای ثبت') return isCrim ? 'closed' : 'execution';
  if (stage === 'تجدیدنظر' || stage === 'فرجام' || stage === 'اعاده دادرسی') return 'appeal';

  const statusNote = caseItem?.currentStatusNote || '';
  const branchText = `${caseItem?.branch || ''} ${caseItem?.complexName || ''}`;
  const evTexts = events.map((e) => `${e.type || ''} ${e.title || ''} ${e.description || ''}`);
  const joinedEvents = evTexts.join(' ');
  const hasLiveHearingStatus = /مقید به وقت رسیدگی/.test(statusNote);

  if (isCrim) {
    if (hasLiveHearingStatus && /دادگاه کیفری/.test(branchText)) return 'hearing';
    if (evTexts.some((t) => isSubstantiveVerdictText(t) && !/دادسرا|منع تعقیب|جلب به دادرسی|کیفرخواست/.test(t)) && !hasLiveHearingStatus) {
      return 'verdict';
    }
    if (/کیفرخواست|قرار جلب به دادرسی|قرار منع تعقیب|قرار موقوفی/.test(joinedEvents)) {
      if (/دادگاه کیفری|وقت رسیدگی/.test(`${branchText} ${statusNote} ${joinedEvents}`)) return 'hearing';
      return 'indictment';
    }
    if (/دادگاه کیفری/.test(branchText)) return 'hearing';
    if (/دادسرا|بازپرسی|دادیاری|تحقیقات مقدماتی/.test(`${branchText} ${joinedEvents}`) || events.length > 1) return 'prosecutor';
    return 'registered';
  }

  const hasExpertOrBriefActivity = /قرار کارشناسی|نظریه کارشناسی|لایحه دفاعیه|جلسه رسیدگی برگزار شد|نظریه داوری/.test(joinedEvents);
  const hasSubstantiveVerdict = evTexts.some((t) => isSubstantiveVerdictText(t));

  if (hasSubstantiveVerdict && !hasLiveHearingStatus) return 'verdict';
  if (hasExpertOrBriefActivity) return 'hearing';

  if (hasLiveHearingStatus || tasks.some((t) => t.taskType === 'جلسه' && t.status !== 'انجام‌شده') || /تعیین وقت رسیدگی/.test(joinedEvents)) {
    return 'scheduled';
  }
  if (/وقت نظارت/.test(statusNote) && events.length >= 4) return 'hearing';
  if (events.some((e) => /ابلاغیه/.test(e.type || '') || /اخطار رفع نقص/.test(e.type || ''))) {
    return 'scheduled';
  }
  return 'registered';
}

/**
 * Detects actionable legal deadlines directly from Adliran entries:
 * 1. Substantive Verdict / Prosecutor final decision -> 20-day Appeal or 10-day Objection
 * 2. Expert Report submitted/notified -> 7-day Objection (Article 260 CPC)
 * 3. Defect Notice (اخطار رفع نقص) -> 10-day remediation if unresolved
 */
function detectLegalDeadlinesFromEntries(logEntries, parsedEvents, passwordOwner) {
  const suggestions = [];
  const pKey = nameKey(passwordOwner || '');

  // Map notification number -> actual delivery date ("ابلاغ و به دفتر شعبه اعاده شد")
  const notifDeliveryDates = new Map();
  for (const e of logEntries) {
    const m = e.text.match(/ابلاغیه شماره\s+(\d+)\s+مورخ\s+\d{4}\/\d{2}\/\d{2}\s+مربوط به\s+(.+?)\s+در تاریخ\s+(\d{4}\/\d{2}\/\d{2})\s+ابلاغ/);
    if (m) {
      notifDeliveryDates.set(m[1], { date: m[3], recipient: cleanPersonName(m[2]) });
    }
  }

  // 1. Check for substantive verdicts / final orders
  for (let i = 0; i < logEntries.length; i += 1) {
    const e = logEntries[i];
    if (!isSubstantiveVerdictText(e.text)) continue;

    const dnMatch = e.text.match(/دادنامه شماره\s+(\d+)/);
    const verdictNo = dnMatch ? dnMatch[1] : '';
    const isProsecutorOrder = /قرار منع تعقیب|قرار موقوفی تعقیب/.test(e.text);
    const defaultDays = isProsecutorOrder ? 10 : 20;

    // Locate the actual notification date to the lawyer ("جهت ابلاغ دادنامه شماره ... برای شما صادر شد")
    let noticeJalali = '';
    if (verdictNo) {
      const forYouEntry = logEntries.find(
        (x) => x.seq > e.seq && x.text.includes(verdictNo) && /جهت ابلاغ دادنامه/.test(x.text) && /برای شما/.test(x.text)
      );
      if (forYouEntry) {
        const nNoM = forYouEntry.text.match(/ابلاغیه شماره\s+(\d+)/);
        if (nNoM && notifDeliveryDates.has(nNoM[1])) {
          noticeJalali = notifDeliveryDates.get(nNoM[1]).date;
        } else {
          noticeJalali = extractPrimaryDate(forYouEntry.text);
        }
      }
      if (!noticeJalali) {
        const anyNotif = logEntries.find((x) => x.seq > e.seq && x.text.includes(verdictNo) && /جهت ابلاغ دادنامه/.test(x.text));
        if (anyNotif) noticeJalali = extractPrimaryDate(anyNotif.text);
      }
    }
    if (!noticeJalali) noticeJalali = extractPrimaryDate(e.text);

    // Check if appeal/objection or re-registration already happened after this verdict
    const subsequentEntries = logEntries.slice(i + 1);
    const alreadyAppealed = subsequentEntries.some((x) =>
      /اعتراض نسبت به تصمیم نهایی|رسیدگی به تجدید\s*نظر|مجددا ثبت گردید/.test(x.text)
    );

    const calc = calculateLegalDeadline(noticeJalali, defaultDays, { excludeNoticeAndActionDay: true });
    if (calc) {
      const remaining = daysUntil(calc.finalDueIso);
      const noticeAge = noticeJalali ? -(daysUntil(jalaliToISO(noticeJalali)) ?? 0) : null;
      suggestions.push({
        id: `dl-verdict-${verdictNo || e.seq}`,
        kind: isProsecutorOrder ? 'prosecutor-objection' : 'appeal',
        title: isProsecutorOrder
          ? 'ثبت لایحه اعتراض به قرار منع/موقوفی تعقیب'
          : `ثبت لایحه تجدیدنظرخواهی${verdictNo ? ` (دادنامه ${toPersianDigits(verdictNo)})` : ''}`,
        promptHeadline: isProsecutorOrder
          ? 'قرار نهایی دادسرا صادر و ابلاغ شده است'
          : `رأی بدوی${verdictNo ? ` (دادنامه ${toPersianDigits(verdictNo)})` : ''} صادر و ابلاغ شده است`,
        noticeDateJalali: noticeJalali,
        days: defaultDays,
        dueDateJalali: calc.finalDueJalali,
        dueDateIso: calc.finalDueIso,
        shiftedDays: calc.shiftedDays,
        shiftReasons: calc.shiftReasons,
        alreadyResolved: alreadyAppealed,
        resolvedNote: alreadyAppealed ? 'اعتراض / تجدیدنظرخواهی پس از این رأی در پرونده ثبت شده است.' : '',
        daysElapsedSinceNotice: noticeAge,
        daysRemaining: remaining,
        selected: !alreadyAppealed && (remaining === null || remaining >= -7),
        statutoryBasis: isProsecutorOrder
          ? 'ماده ۲۷۰ قانون آیین دادرسی کیفری (مهلت ۱۰ روزه اعتراض) + مواد ۴۴۴ و ۴۴۵ ق.آ.د.م'
          : 'ماده ۳۳۶ ق.آ.د.م / ماده ۴۳۱ ق.آ.د.ک (مهلت ۲۰ روزه تجدیدنظرخواهی) + مواد ۴۴۴ و ۴۴۵ ق.آ.د.م'
      });
    }
  }

  // 2. Check for Expert Report submission / notification -> 7-day objection (Article 260 CPC)
  let latestExpertIdx = -1;
  let latestExpertName = '';
  let latestExpertNoticeJalali = '';
  for (let i = 0; i < logEntries.length; i += 1) {
    const text = logEntries[i].text;
    if (/(?:تسلیم|تقدیم)\s+نظریه کارشناسی/.test(text)) {
      latestExpertIdx = i;
      const fm = text.match(/»\s*([آ-ی\s]{3,45}?)\s*«/) || text.match(/از طرف\s+([آ-ی\s]{3,45}?)\s+(?:با موضوع|موضوع|«)/);
      if (fm) latestExpertName = cleanPersonName(fm[1]);
      latestExpertNoticeJalali = extractPrimaryDate(text);
    } else if (/به لحاظ ابلاغ نظریه کارشناسی/.test(text)) {
      if (latestExpertIdx === -1) latestExpertIdx = i;
      latestExpertNoticeJalali = extractPrimaryDate(text) || latestExpertNoticeJalali;
    }
  }

  if (latestExpertIdx !== -1 && latestExpertNoticeJalali) {
    // Check if the lawyer got an ablaghieh on or right after submission
    const lawyerNotifAfter = logEntries.find(
      (x, idx) =>
        idx >= Math.max(0, latestExpertIdx - 15) &&
        /ابلاغیه شماره/.test(x.text) &&
        /ابلاغ و به دفتر شعبه اعاده شد/.test(x.text) &&
        pKey &&
        nameKey(x.text).includes(pKey) &&
        extractPrimaryDate(x.text) >= latestExpertNoticeJalali
    );
    const finalNoticeJalali = lawyerNotifAfter ? extractPrimaryDate(lawyerNotifAfter.text) : latestExpertNoticeJalali;

    const afterExpert = logEntries.slice(latestExpertIdx + 1);
    const alreadyObjected = afterExpert.some((x) =>
      /اعتراض به نظریه کارشناسی|اظهارنظر.*کارشناسی|تقاضای جلب نظر کارشناس/.test(x.text)
    );
    const calc = calculateLegalDeadline(finalNoticeJalali, 7, { excludeNoticeAndActionDay: true });
    if (calc) {
      const remaining = daysUntil(calc.finalDueIso);
      const noticeAge = finalNoticeJalali ? -(daysUntil(jalaliToISO(finalNoticeJalali)) ?? 0) : null;
      suggestions.push({
        id: `dl-expert-${latestExpertIdx}`,
        kind: 'expert-objection',
        title: `ثبت لایحه اظهارنظر / اعتراض به نظریه کارشناسی${latestExpertName ? ` (${latestExpertName})` : ''}`,
        promptHeadline: `نظریه کارشناسی${latestExpertName ? ` (${latestExpertName})` : ''} واصل و ابلاغ شده است`,
        noticeDateJalali: finalNoticeJalali,
        days: 7,
        dueDateJalali: calc.finalDueJalali,
        dueDateIso: calc.finalDueIso,
        shiftedDays: calc.shiftedDays,
        shiftReasons: calc.shiftReasons,
        alreadyResolved: alreadyObjected,
        resolvedNote: alreadyObjected ? 'لایحه مرتبط با اعتراض/اظهارنظر کارشناسی پس از این تاریخ ثبت شده است.' : '',
        daysElapsedSinceNotice: noticeAge,
        daysRemaining: remaining,
        selected: !alreadyObjected && (remaining === null || remaining >= -5),
        statutoryBasis: 'ماده ۲۶۰ قانون آیین دادرسی مدنی (مهلت ۷ روزه اظهارنظر نسبت به نظریه کارشناسی) + مواد ۴۴۴ و ۴۴۵ ق.آ.د.م'
      });
    }
  }

  // 3. Check for unresolved Defect Notice (اخطار رفع نقص — 10 days)
  for (let i = 0; i < logEntries.length; i += 1) {
    const text = logEntries[i].text;
    const defM = text.match(/جهت رفع نقص ظرف مدت\s+(\d+)\s+روز/);
    if (!defM) continue;
    const days = Number(defM[1]) || 10;
    const nNoM = text.match(/ابلاغیه شماره\s+(\d+)/);
    const noticeJalali = (nNoM && notifDeliveryDates.has(nNoM[1]))
      ? notifDeliveryDates.get(nNoM[1]).date
      : extractPrimaryDate(text);

    const afterDefect = logEntries.slice(i + 1);
    const resolved = afterDefect.some((x) =>
      /تکمیل بودن پرونده|وقت رسیدگی.*تعیین|قرار تامین خواسته|جهت حضور.*برای رسیدگی/.test(x.text)
    );
    if (resolved) continue;

    const calc = calculateLegalDeadline(noticeJalali, days, { excludeNoticeAndActionDay: true });
    if (calc) {
      const remaining = daysUntil(calc.finalDueIso);
      const noticeAge = noticeJalali ? -(daysUntil(jalaliToISO(noticeJalali)) ?? 0) : null;
      suggestions.push({
        id: `dl-defect-${i}`,
        kind: 'defect',
        title: 'رفع نقص دادخواست / تکمیل مدارک شعبه',
        promptHeadline: `اخطار رفع نقص با مهلت ${toPersianDigits(days)} روز صادر شده است`,
        noticeDateJalali: noticeJalali,
        days,
        dueDateJalali: calc.finalDueJalali,
        dueDateIso: calc.finalDueIso,
        shiftedDays: calc.shiftedDays,
        shiftReasons: calc.shiftReasons,
        alreadyResolved: false,
        resolvedNote: '',
        daysElapsedSinceNotice: noticeAge,
        daysRemaining: remaining,
        selected: remaining === null || remaining >= -3,
        statutoryBasis: `ماده ۵۴ قانون آیین دادرسی مدنی (مهلت ${toPersianDigits(days)} روزه رفع نقص) + مواد ۴۴۴ و ۴۴۵ ق.آ.د.م`
      });
    }
  }

  return suggestions;
}

const UNNUMBERED_ENTRY_STARTER_RX = /^(?:در تاریخ\s+\d{4}\/\d{2}\/\d{2}\s+وقت|پرونده کلاسه\s+\d+|پرونده با علت طرح|ابلاغیه (?:شماره|مورخ)|دستور قضایی مبنی بر|قرار (?:کارشناسی|نیابت|تامین)|لایحه به شماره|نامه (?:صادره|وارده)|اعتراض نسبت به تصمیم نهایی|نسبت به (?:دعو[یا]|اتهام))/;

export function parseAdliranReport(rawInput) {
  const rawLines = String(rawInput || '')
    .split(/\r?\n/)
    .map((l) => normalizePersian(l))
    .filter((l) => l && !l.includes('resultcase.adliran.ir') && !/^پایانه رسمی قوه قضائیه/.test(l));

  const fullText = rawLines.join('\n');

  const caseNoMatch =
    fullText.match(/شماره پرونده\s*:?\s*(\d{14,20})/) ||
    fullText.match(/پرونده کلاسه\s*(\d{14,20})/) ||
    fullText.match(/caseNo=(\d{14,20})/);
  const caseNumber = caseNoMatch ? caseNoMatch[1] : '';

  const subRowMatch = fullText.match(/ردیف فرعی\s*:?\s*(\d{1,4})/);
  const subRow = subRowMatch ? subRowMatch[1] : '';

  const archiveMatch = fullText.match(/شماره بایگانی\s*:?\s*(\d{4,12})/);
  const archiveNumber = archiveMatch ? archiveMatch[1] : '';

  const lastChangeMatch = fullText.match(/آخرین تغییر ثبت شده.*?(\d{4}\/\d{2}\/\d{2})(?:\s*(?:راس\s+)?ساعت\s*(\d{2}:\d{2}))?/);
  const lastChangeJalali = lastChangeMatch ? lastChangeMatch[1] : '';

  const pwdOwnerMatch = fullText.match(/رمز وارد شده مربوط به\s+(.+?)\s+می\s*باشد/);
  const passwordOwner = pwdOwnerMatch ? cleanPersonName(pwdOwnerMatch[1]) : '';

  // Split numbered lines AND rescue unnumbered event starters (like dropped numbers in 5.pdf & 6.pdf)
  const numberedEntries = [];
  let current = null;
  for (const ln of rawLines) {
    // Handle leading "-" with missing number (e.g. "- ابلاغیه شماره ..." in 3.pdf & 4.pdf)
    const dashOnlyM = ln.match(/^-\s+(.+)$/);
    const numM = ln.match(/^-?\s*(\d{1,3})\s*[-–.]?\s+(.+)$/);
    const strictNumM = ln.match(/^-?\s*(\d{1,3})\s*[-–.]\s*(.+)$/);

    const m = strictNumM || (numM && UNNUMBERED_ENTRY_STARTER_RX.test(numM[2]) ? numM : null);
    if (m) {
      const seq = Number(m[1]);
      if (current === null || (seq > current.seq && seq - current.seq <= 8)) {
        if (current) numberedEntries.push(current);
        current = { seq, text: m[2].trim() };
        continue;
      }
    } else if (dashOnlyM && UNNUMBERED_ENTRY_STARTER_RX.test(dashOnlyM[1])) {
      const inferredSeq = current ? current.seq + 1 : 1;
      if (current) numberedEntries.push(current);
      current = { seq: inferredSeq, text: dashOnlyM[1].trim() };
      continue;
    } else if (current && UNNUMBERED_ENTRY_STARTER_RX.test(ln)) {
      const inferredSeq = current.seq + 1;
      numberedEntries.push(current);
      current = { seq: inferredSeq, text: ln.trim() };
      continue;
    }

    if (current) {
      current.text = `${current.text} ${ln}`.replace(/\s+/g, ' ').trim();
    }
  }
  if (current) numberedEntries.push(current);

  const currentStatusLines = [];
  const logEntries = [];
  let nextSupervisionJalali = '';
  let nextHearingJalali = '';
  let nextHearingTime = '';

  for (const entry of numberedEntries) {
    const isStatusHeader =
      entry.seq <= 3 &&
      (/^پرونده\s+(مقید|منتظر|در انتظار|در جریان|مختومه|آماده)/.test(entry.text) ||
        (/وقت (?:نظارت|رسیدگی) به تاریخ/.test(entry.text) && !/تعیین گردید|تجدید|باطل/.test(entry.text)));

    if (isStatusHeader) {
      currentStatusLines.push(entry.text);
      const supM = entry.text.match(/وقت نظارت به تاریخ\s+(\d{4}\/\d{2}\/\d{2})/);
      if (supM) nextSupervisionJalali = supM[1];
      const hearM = entry.text.match(/وقت رسیدگی به تاریخ\s+(\d{4}\/\d{2}\/\d{2})(?:\s*(?:راس\s+)?ساعت\s+(\d{2}:\d{2}))?/);
      if (hearM) {
        nextHearingJalali = hearM[1];
        nextHearingTime = hearM[2] || '';
      }
    } else {
      logEntries.push(entry);
    }
  }

  // Registration entry can appear anywhere (seq #1, #2, #3, or #17 as in 4.pdf)
  const regEntry =
    logEntries.find((e) => /پرونده کلاسه/.test(e.text) && (/ثبت گردید/.test(e.text) || /ارجاع/.test(e.text))) ||
    numberedEntries.find((e) => /پرونده کلاسه/.test(e.text));

  let title = '';
  let complexName = '';
  let branch = '';
  let registeredJalali = '';
  let stageReason = '';

  if (regEntry) {
    const t = regEntry.text;
    const reasonM = t.match(/با علت طرح\s+(.+?)\s+(?:نسبت به|و موضوع)/);
    if (reasonM) stageReason = reasonM[1].trim();

    const claimM =
      t.match(/نسبت به\s+(?:خواسته\s*های|اتهام\s*های|اتهامات|خواسته|اتهام)\s+(.+?)\s+در\s+(?:دادگاه|دادسرا|شورای|شعبه|دیوان|مجتمع)/) ||
      t.match(/و موضوع\s+(?:خواسته\s*های|اتهام\s*های|اتهامات|خواسته|اتهام)\s+(.+?)\s+(?:به|در)\s+(?:شعبه|دادگاه|دادسرا|شورای|مجتمع)/);
    if (claimM) {
      title = claimM[1].replace(/\s*\.{2,}\s*$/, '').trim();
    }

    const complexM = t.match(/در\s+((?:دادگاه|دادسرا|شورای|مجتمع|دیوان)[^،.]+?)\s+(?:به|در)\s+تاریخ\s+(\d{4}\/\d{2}\/\d{2})/);
    if (complexM) {
      complexName = complexM[1].trim();
      registeredJalali = complexM[2];
    }

    if (!registeredJalali) {
      const regDateM = t.match(/(?:به|در)\s+تاریخ\s+(\d{4}\/\d{2}\/\d{2})\s+ثبت گردید/);
      if (regDateM) registeredJalali = regDateM[1];
    }

    const branchM = t.match(BRANCH_PHRASE_RX);
    if (branchM) {
      branch = branchM[1].trim();
    }
  }

  // Fallback branch search across all entries (preferring primary court over temporary نیابت branch)
  if (!branch) {
    for (const e of logEntries) {
      if (/نیابت قضایی/.test(e.text)) continue;
      const bm = e.text.match(BRANCH_PHRASE_RX);
      if (bm) {
        branch = bm[1].trim();
        break;
      }
    }
  }

  if (!title) {
    title = caseNumber ? `پرونده کلاسه ${toPersianDigits(caseNumber)}` : 'پرونده واردشده از عدلیران';
  }

  // Separate Self-Lawyer, Other Lawyers (اعلام وکالت), Experts, and Litigants
  const allLawyersByKey = new Map();
  const expertsByKey = new Map();
  const partiesByKey = new Map();
  const goldenPlaintiffs = [];
  const goldenDefendants = [];
  const hearingOrderKeys = [];

  const registerLawyer = (rawName) => {
    const name = cleanPersonName(rawName);
    if (!isValidPersonName(name)) return;
    const key = nameKey(name);
    if (!allLawyersByKey.has(key)) allLawyersByKey.set(key, name);
  };

  const registerExpert = (rawName) => {
    const name = cleanPersonName(rawName);
    if (!isValidPersonName(name)) return;
    const key = nameKey(name);
    if (!expertsByKey.has(key)) expertsByKey.set(key, name);
  };

  const registerPartyCandidate = (rawName) => {
    const name = cleanPersonName(rawName);
    if (!isValidPersonName(name)) return null;
    const key = nameKey(name);
    const existing = partiesByKey.get(key);
    if (existing) {
      existing.count += 1;
      if (name.length > existing.name.length) existing.name = name;
    } else {
      partiesByKey.set(key, { name, count: 1 });
    }
    return { key, name: partiesByKey.get(key).name };
  };

  // Pass 1: Identify Lawyers, Experts (STRICTLY from expert orders, NOT judicial deputy), and Golden Phrasing
  for (const e of logEntries) {
    const text = e.text;

    if (/اعلام وکالت/.test(text)) {
      const m =
        text.match(/»\s*([آ-ی\s]{4,45}?)\s*«/) ||
        text.match(/از طرف\s+([آ-ی\s]{4,45}?)\s+(?:با موضوع|موضوع)/);
      if (m) registerLawyer(m[1]);
    }

    // ONLY extract expert from قرار کارشناسی (never from قرار نیابت قضایی!)
    if (/قرار کارشناسی/.test(text)) {
      const expM = text.match(/مجری قرار\s*:?\s*([آ-ی\s]{4,45}?)(?:\s*[:،.\-]|(?:\s+مهلت)|$)/);
      if (expM) registerExpert(expM[1]);
    }

    const expAttendM = text.match(/جهت حضور\s+([آ-ی\s]{4,45}?)\s+ظرف مدت.*?(?:قرار کارشناسی|نظریه کارشناسی|ادای توضیح)/);
    if (expAttendM) registerExpert(expAttendM[1]);

    if (/لایحه به شماره/.test(text) && /(?:(?:تسلیم|تقدیم)\s+نظریه کارشناسی|درخواست صدور معرفی نامه|افزایش حق الزحمه کارشناسی)/.test(text)) {
      const bm =
        text.match(/»\s*([آ-ی\s]{4,45}?)\s*«/) ||
        text.match(/از طرف\s+([آ-ی\s]{4,45}?)\s+(?:با موضوع|موضوع)/);
      if (bm) registerExpert(bm[1]);
    }

    const claimPartiesM = text.match(/نسبت به دعو[یا]\s+(.+?)\s+به طرفیت\s+(.+?)\s+(?:مبنی بر|به موجب|در خصوص|با موضوع)/);
    if (claimPartiesM) {
      for (const p of claimPartiesM[1].split(/\s+و\s+/)) {
        const res = registerPartyCandidate(p);
        if (res && !goldenPlaintiffs.some((x) => nameKey(x) === res.key)) {
          goldenPlaintiffs.push(res.name);
        }
      }
      for (const d of claimPartiesM[2].split(/\s+و\s+/)) {
        const res = registerPartyCandidate(d);
        if (res && !goldenDefendants.some((x) => nameKey(x) === res.key)) {
          goldenDefendants.push(res.name);
        }
      }
    }
  }

  // Confirm passwordOwner as primary counsel when not listed as a direct litigant
  let selfLawyerName = '';
  if (passwordOwner && isValidPersonName(passwordOwner)) {
    const pKey = nameKey(passwordOwner);
    const isGoldenLitigant =
      goldenPlaintiffs.some((x) => nameKey(x) === pKey) ||
      goldenDefendants.some((x) => nameKey(x) === pKey);
    const summonedAsParty = logEntries.some(
      (e) => /جهت حضور/.test(e.text) && /برای رسیدگی/.test(e.text) && !/جهت حضور شما/.test(e.text) && nameKey(e.text).includes(pKey)
    );
    const hasCounselSignal =
      allLawyersByKey.has(pKey) ||
      logEntries.some((e) => /مثبت سمت شما|اعلام وکالت|توسط وکیل/.test(e.text));

    if (!isGoldenLitigant && (hasCounselSignal || !summonedAsParty)) {
      registerLawyer(passwordOwner);
      selfLawyerName = allLawyersByKey.get(pKey) || passwordOwner;
    }
  }

  // Pass 2: Extract all litigant candidates (institutions automatically rejected by isValidPersonName)
  for (const e of logEntries) {
    const text = e.text;

    const notifM = text.match(/مربوط به\s+(.+?)\s+در تاریخ\s+\d{4}\/\d{2}\/\d{2}/);
    if (notifM) registerPartyCandidate(notifM[1]);

    const attendHearingM = text.match(/جهت حضور\s+(.+?)\s+در تاریخ.*?برای رسیدگی/);
    if (attendHearingM) {
      for (const part of attendHearingM[1].split(/\s+و\s+/)) {
        const res = registerPartyCandidate(part);
        if (res && !hearingOrderKeys.includes(res.key)) hearingOrderKeys.push(res.key);
      }
    }

    const verdictNotifyM = text.match(/جهت ابلاغ دادنامه شماره\s+\d+\s+مورخ\s+\d{4}\/\d{2}\/\d{2}\s+برای\s+(.+?)\s+صادر شد/);
    if (verdictNotifyM) {
      for (const part of verdictNotifyM[1].split(/\s+و\s+/)) {
        registerPartyCandidate(part);
      }
    }

    const briefM =
      text.match(/»\s*([آ-ی\s]{4,45}?)\s*«/) ||
      text.match(/از طرف\s+([آ-ی\s]{4,45}?)\s+(?:با موضوع|موضوع)/);
    if (briefM) registerPartyCandidate(briefM[1]);
  }

  const selfKey = nameKey(selfLawyerName);
  const detectedLawyers = [...allLawyersByKey.values()];
  const detectedOtherLawyers = [...allLawyersByKey.entries()]
    .filter(([k]) => k !== selfKey)
    .map(([, v]) => v);
  const detectedExperts = [...expertsByKey.values()];
  const goldenPlaintiffKeys = new Set(goldenPlaintiffs.map((x) => nameKey(x)));
  const goldenDefendantKeys = new Set(goldenDefendants.map((x) => nameKey(x)));

  const detectedParties = [...partiesByKey.entries()]
    .filter(([k]) => !allLawyersByKey.has(k) && !expertsByKey.has(k))
    .sort((a, b) => {
      const aPl = goldenPlaintiffKeys.has(a[0]) ? 0 : goldenDefendantKeys.has(a[0]) ? 1 : 2;
      const bPl = goldenPlaintiffKeys.has(b[0]) ? 0 : goldenDefendantKeys.has(b[0]) ? 1 : 2;
      if (aPl !== bPl) return aPl - bPl;
      const idxA = hearingOrderKeys.indexOf(a[0]);
      const idxB = hearingOrderKeys.indexOf(b[0]);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return b[1].count - a[1].count;
    })
    .map(([, val]) => val.name);

  const suggestedPlaintiffs = goldenPlaintiffs.length
    ? goldenPlaintiffs.filter((x) => !allLawyersByKey.has(nameKey(x)) && !expertsByKey.has(nameKey(x)))
    : detectedParties.length
    ? [detectedParties[0]]
    : [];

  const suggestedPlaintiffKeySet = new Set(suggestedPlaintiffs.map((x) => nameKey(x)));
  const suggestedDefendants = goldenDefendants.length
    ? goldenDefendants.filter((x) => !allLawyersByKey.has(nameKey(x)) && !expertsByKey.has(nameKey(x)))
    : detectedParties.filter((x) => !suggestedPlaintiffKeySet.has(nameKey(x)));

  // Track cancelled supervision dates across ALL lines (even if sequence number was dropped)
  const cancelledSupDates = new Set();
  for (const e of logEntries) {
    const cancelM = e.text.match(/وقت نظارت مورخ\s+(\d{4}\/\d{2}\/\d{2})\s+باطل شد/);
    if (cancelM) cancelledSupDates.add(cancelM[1]);
  }
  // Also scan raw fullText just in case
  const rawCancelMatches = fullText.matchAll(/وقت نظارت مورخ\s+(\d{4}\/\d{2}\/\d{2})\s+باطل شد/g);
  for (const cm of rawCancelMatches) cancelledSupDates.add(cm[1]);

  const parsedEvents = logEntries.map((entry) => {
    const { type, isMilestone } = classifyAdliranEvent(entry.text);
    const jalaliDate = extractPrimaryDate(entry.text) || lastChangeJalali || registeredJalali;
    const occurredOn = jalaliToISO(jalaliDate) || todayISO();
    const eventTitle = buildEventSummary(entry.text, type);
    return {
      seq: entry.seq,
      type,
      isMilestone,
      title: eventTitle,
      description: entry.text,
      occurredOn,
      occurredOnJalali: jalaliDate,
      adliranKey: `adl-${entry.seq}-${occurredOn}`
    };
  });

  if (!nextSupervisionJalali && !nextHearingJalali) {
    const lastSup = [...parsedEvents]
      .reverse()
      .find((e) => e.type === 'وقت نظارت' && !/باطل شد/.test(e.description));
    if (lastSup) {
      const m = lastSup.description.match(/برای تاریخ\s+(\d{4}\/\d{2}\/\d{2})/);
      if (m && !cancelledSupDates.has(m[1])) {
        nextSupervisionJalali = m[1];
      }
    }
  }

  const stats = {
    totalEvents: parsedEvents.length,
    milestones: parsedEvents.filter((e) => e.isMilestone).length,
    notifications: parsedEvents.filter((e) => e.type.includes('ابلاغ')).length,
    orders: parsedEvents.filter((e) => e.type === 'دستور قضایی').length,
    briefs: parsedEvents.filter((e) => e.type === 'ثبت لایحه' || e.type === 'ابلاغ نظریه کارشناسی').length,
    expertOrders: parsedEvents.filter((e) => e.type === 'تعیین کارشناس').length,
    scheduleChanges: parsedEvents.filter((e) => e.type === 'وقت نظارت' || e.type === 'تعیین وقت رسیدگی').length
  };

  const registeredIso = jalaliToISO(registeredJalali) || (parsedEvents[0]?.occurredOn ?? '');
  const durationDays = registeredIso ? Math.max(0, -(daysUntil(registeredIso) ?? 0)) : 0;

  const category = inferCategory(branch || complexName, title, fullText, regEntry?.text || '');
  const stage = inferStage(`${stageReason} ${currentStatusLines.join(' ')}`, logEntries);
  const currentStatusNote = currentStatusLines.join(' · ');

  const detectedPhase = inferCasePhase(
    {
      category,
      branch,
      complexName,
      stage,
      status: stage === 'مختومه' ? 'مختومه' : 'در جریان',
      currentStatusNote,
      nextHearingDate: jalaliToISO(nextHearingJalali) || null,
      nextSupervisionDate: jalaliToISO(nextSupervisionJalali) || null
    },
    [...parsedEvents].reverse(),
    []
  );

  // Automatic legal deadline suggestions (verdict appeal 20d, expert objection 7d, defect 10d)
  const suggestedDeadlines = detectLegalDeadlinesFromEntries(logEntries, parsedEvents, selfLawyerName || passwordOwner);

  return {
    ok: Boolean(caseNumber || parsedEvents.length > 0),
    caseNumber,
    uniqueCaseNumber: caseNumber,
    subRow,
    archiveNumber,
    title,
    complexName,
    branch,
    category,
    stage,
    registeredJalali,
    registeredIso,
    lastChangeJalali,
    passwordOwner,
    selfLawyerName,
    currentStatusLines,
    currentStatusNote,
    nextSupervisionJalali,
    nextHearingJalali,
    nextHearingTime,
    detectedLawyers,
    detectedOtherLawyers,
    detectedParties,
    detectedExperts,
    suggestedPlaintiffs,
    suggestedDefendants,
    suggestedPlaintiff: suggestedPlaintiffs.join('، '),
    suggestedDefendant: suggestedDefendants.join('، '),
    suggestedDeadlines,
    detectedPhase,
    durationDays,
    stats,
    events: parsedEvents
  };
}
