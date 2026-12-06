import { daysUntil, dateUrgency, todayJalali, toEnglishDigits, toPersianDigits } from '../dateUtils';

export const CATEGORIES = ['حقوقی', 'کیفری', 'خانواده', 'ثبتی', 'تجاری', 'اداری و گمرکی'];
export const CASE_STATUSES = ['در جریان', 'مختومه'];
export const OUTCOMES = ['در انتظار رأی', 'برد', 'باخت', 'صلح و سازش'];
export const PRIORITIES = ['عادی', 'مهم', 'فوری'];
export const TASK_STATUSES = ['در انتظار', 'در حال انجام', 'انجام‌شده'];
export const TASK_TYPES = ['اقدام', 'جلسه', 'مهلت قانونی', 'پیگیری اداری'];
export const TRANSACTION_TYPES = ['دریافت حق‌الوکاله', 'هزینه پرداختی وکیل', 'قسط توافقی / موعد پرداخت', 'تسویه با وکیل همکار'];
export const RELATION_TYPES = [
  'تجدیدنظر / اعتراض',
  'اجرای احکام / اجرای ثبت',
  'نیابت قضایی',
  'دعوای طاری / تقابل',
  'تأمین خواسته / دستور موقت',
  'فرجام / اعاده دادرسی',
  'پرونده مرتبط'
];

export const EMPTY_CASE = {
  title: '', caseNumber: '', archiveNumber: '', uniqueCaseNumber: '',
  complexName: '', judgeName: '', opposingCounsel: '',
  coCounselName: '', coCounselSharePercent: '', coCounselShareAmount: '0',
  category: 'حقوقی', status: 'در جریان', stage: 'بدوی', outcome: 'در انتظار رأی',
  clientName: '', clientRole: 'خواهان', opponentName: '', branch: '',
  notes: '', tags: '',
  totalFee: '0', paidFee: '0', advanceFee: '0',
  successFee: '0', successFeeType: 'fixed', successFeePercent: '', successFeeBaseValue: '0',
  realizedSuccessFee: 0, successFeeConvertedAt: null,
  appealFee: '0', executionFee: '0', courtCosts: '0', taxRate: '',
  checklist: [], relatedLinks: []
};

export const EMPTY_TRANSACTION = {
  caseId: '', type: TRANSACTION_TYPES[0], title: '', amount: '',
  dateJalali: todayJalali(), dueDateJalali: '', note: ''
};

export const EMPTY_TASK = {
  caseId: '', title: '', dueDateJalali: '', priority: 'عادی', statutoryBasis: '',
  status: 'در انتظار', isLegalDeadline: false, taskType: 'اقدام',
  assignee: '',
  sessionTime: '', sessionKind: 'جلسه اول', noticeDateJalali: '',
  daysAllowed: '', deadlineVerified: false
};

export const EMPTY_EVENT = {
  type: 'ابلاغ رأی', title: '', occurredOnJalali: todayJalali(), description: ''
};

export const DEFAULT_PROFILE = {
  lawyerName: '',
  licenseNumber: '',
  barAssociation: '',
  officePhone: '',
  officeAddress: '',
  defaultTaxRate: ''
};

export const SEED_SIGNATURES = {
  'case-101': { title: 'مطالبه وجه چک صیادی و خسارت تاخیر تادیه', caseNumber: '۱۴۰۳۹۱۹۲۰۰۰۱۲۴۵۸۹۱', archiveNumber: '۰۳۰۰۸۴۲', category: 'حقوقی', status: 'نیازمند اقدام', outcome: 'در انتظار رای', clientName: 'شرکت بازرگانی آریا گستر', clientRole: 'خواهان', opponentName: 'محسن رضایی', branch: 'شعبه ۱۲ دادگاه عمومی حقوقی تهران', nextAction: 'ثبت لایحه دفاعیه تکمیلی و پیگیری قرار تامین خواسته', actionDeadline: '۱۴۰۵/۰۸/۱۴', urgency: 'فوری', needsAction: true, totalFee: 85000000, paidFee: 50000000, createdAt: '۱۴۰۵/۰۵/۱۰', notes: 'چک به مبلغ ۱.۲ میلیارد تومان برگشت خورده است. دستور توقیف خودرو و حساب بانکی خوانده از طریق اجرای ثبت و دادگاه پیگیری شد.' },
  'case-102': { title: 'شکایت کلاهبرداری رایانه‌ای و تحصیل مال از طریق نامشروع', caseNumber: '۱۴۰۳۹۱۹۲۰۰۰۹۸۳۱۲۰۴', archiveNumber: '۰۳۰۱۹۵۵', category: 'کیفری', status: 'نیازمند اقدام', outcome: 'در انتظار رای', clientName: 'دکتر سارا محمدی', clientRole: 'شاکی', opponentName: 'بهرام کاظمی و شرکا', branch: 'شعبه ۴ بازپرسی دادسرای جرایم رایانه‌ای (ناحیه ۳۱)', nextAction: 'اعتراض به قرار منع تعقیب متهم ردیف دوم (مهلت ۱۰ روزه)', actionDeadline: '۱۴۰۵/۰۸/۱۶', urgency: 'فوری', needsAction: true, totalFee: 120000000, paidFee: 90000000, createdAt: '۱۴۰۵/۰۴/۱۸', notes: 'پرونده در پلیس فتا مستندسازی شده و تراکنش‌های بانکی ضمیمه پرونده است. نسبت به متهم ردیف اول قرار جلب به دادرسی صادر شده است.' },
  'case-103': { title: 'الزام به تنظیم سند رسمی آپارتمان و تحویل مبیع', caseNumber: '۱۴۰۲۹۱۹۲۰۰۰۵۵۴۳۱۰۹', archiveNumber: '۰۲۱۲۳۹۰', category: 'حقوقی', status: 'مختومه', outcome: 'برد', clientName: 'مهندس امیرحسین نادری', clientRole: 'خواهان', opponentName: 'سازندگان مسکن پارس', branch: 'شعبه ۲۸ دادگاه تجدیدنظر استان تهران', nextAction: 'پیگیری اجرائیه جهت انتقال سند در دفترخانه', actionDeadline: '۱۴۰۵/۰۸/۳۰', urgency: 'عادی', needsAction: false, totalFee: 95000000, paidFee: 95000000, createdAt: '۱۴۰۴/۱۱/۰۲', notes: 'دادگاه بدوی و تجدیدنظر حکم قطعی به نفع موکل مبنی بر الزام به تنظیم سند رسمی و پرداخت خسارت روزانه تاخیر تحویل صادر نمودند.' },
  'case-104': { title: 'خیانت در امانت و جعل امضای شرکتی', caseNumber: '۱۴۰۲۹۱۹۲۰۰۰۷۷۱۲۳۸۰', archiveNumber: '۰۲۰۸۸۷۱', category: 'کیفری', status: 'مختومه', outcome: 'برد', clientName: 'فرهاد شریفی (مدیرعامل)', clientRole: 'متهم (دفاع)', opponentName: 'شرکت پخش البرز', branch: 'شعبه ۱۰۵ دادگاه کیفری دو تهران', nextAction: 'پرونده مختومه - حکم برائت قطعی صادر شد', actionDeadline: '-', urgency: 'عادی', needsAction: false, totalFee: 110000000, paidFee: 110000000, createdAt: '۱۴۰۴/۰۹/۱۴', notes: 'با ارجاع به هیئت ۳ نفره کارشناسی خط و امضا و اثبات وجود رابطه مالی حسابداری، حکم برائت موکل از اتهام خیانت در امانت صادر شد.' },
  'case-105': { title: 'فسخ قرارداد مشارکت در ساخت و مطالبه وجه التزام', caseNumber: '۱۴۰۳۹۱۹۲۰۰۰۳۳۹۱۰۲۲', archiveNumber: '۰۳۰۴۴۱۲', category: 'حقوقی', status: 'در جریان', outcome: 'در انتظار رای', clientName: 'حاج علی‌اکبر تهرانی', clientRole: 'خواهان', opponentName: 'پیمانکاری نوین سازه', branch: 'شعبه ۵ دادگاه عمومی حقوقی شمیرانات', nextAction: 'حضور در جلسه رسیدگی دادگاه و ارائه تامین دلیل', actionDeadline: '۱۴۰۵/۰۸/۲۱', urgency: 'نزدیک', needsAction: true, totalFee: 150000000, paidFee: 75000000, createdAt: '۱۴۰۵/۰۶/۰۱', notes: 'تامین دلیل در خصوص توقف بیش از ۶ ماه پروژه اخذ شده و اظهارنامه فسخ قرارداد رسماً ابلاغ گردیده است.' },
  'case-106': { title: 'مطالبه مهریه، نفقه و اجرت‌المثل ایام زوجیت', caseNumber: '۱۴۰۳۹۱۹۲۰۰۰۶۱۹۰۴۴۱', archiveNumber: '۰۳۰۵۱۰۹', category: 'خانواده', status: 'مختومه', outcome: 'صلح و سازش', clientName: 'مریم سعیدی', clientRole: 'خواهان', opponentName: 'کامران جاوید', branch: 'شعبه ۲۴۵ دادگاه خانواده تهران (ونک)', nextAction: 'تنظیم گزارش اصلاحی و انتقال ۳ دانگ منزل مسکونی', actionDeadline: '-', urgency: 'عادی', needsAction: false, totalFee: 60000000, paidFee: 60000000, createdAt: '۱۴۰۵/۰۲/۱۰', notes: 'با مذاکرات انجام‌شده بین طرفین، گزارش اصلاحی مبنی بر انتقال سه دانگ آپارتمان در قبال ابراء مابقی مهریه تنظیم و مختومه شد.' },
  'case-107': { title: 'دعوای خلع ید و قلع و قمع بنای احداثی در ملک مشاع', caseNumber: '۱۴۰۲۹۱۹۲۰۰۰۸۸۱۲۰۹۹', archiveNumber: '۰۲۰۹۹۳۴', category: 'حقوقی', status: 'مختومه', outcome: 'باخت', clientName: 'کیوان مرادی', clientRole: 'خوانده (دفاع)', opponentName: 'ورثه مرحوم محمودی', branch: 'شعبه ۱۵ دادگاه تجدیدنظر استان البرز', nextAction: 'بررسی امکان اعاده دادرسی یا فرجام‌خواهی', actionDeadline: '-', urgency: 'عادی', needsAction: false, totalFee: 45000000, paidFee: 45000000, createdAt: '۱۴۰۴/۰۸/۲۰', notes: 'به دلیل عدم وجود اذن کتبی از تمامی شرکای ملک مشاعی، حکم خلع ید علیه موکل صادر گردید.' },
  'case-108': { title: 'شکایت تصرف عدوانی و ممانعت از حق در اراضی دماوند', caseNumber: '۱۴۰۳۹۱۹۲۰۰۰۴۴۱۰۲۸۸', archiveNumber: '۰۳۰۶۷۱۲', category: 'کیفری', status: 'مختومه', outcome: 'برد', clientName: 'پرویز جمشیدی', clientRole: 'شاکی', opponentName: 'رضا طاهری', branch: 'شعبه ۱۰۱ دادگاه کیفری دو دماوند', nextAction: 'اجرای حکم رفع تصرف و تحویل ملک به موکل', actionDeadline: '۱۴۰۵/۰۸/۲۸', urgency: 'عادی', needsAction: false, totalFee: 90000000, paidFee: 70000000, createdAt: '۱۴۰۵/۰۱/۲۵', notes: 'صدور دستور موقت رفع تصرف عدوانی و متعاقباً صدور حکم محکومیت متهم به رفع تصرف و جزای نقدی.' }
};

export function isUnmodifiedSeed(record) {
  const signature = SEED_SIGNATURES[record?.id];
  return Boolean(signature && Object.entries(signature).every(([key, value]) => record?.[key] === value));
}

export function toNumber(value) {
  const normalized = toEnglishDigits(value).replace(/[,٬،\s]/g, '');
  const number = Number(normalized);
  return Number.isFinite(number) ? number : 0;
}

export function formatNumberWithCommas(value) {
  const raw = toEnglishDigits(value).replace(/[^\d]/g, '');
  if (!raw) return '';
  return Number(raw).toLocaleString('en-US');
}

const ONES = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
const TEENS = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
const TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
const HUNDREDS = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
const SCALES = ['', 'هزار', 'میلیون', 'میلیارد', 'هزار میلیارد'];

function chunkToPersianWords(n) {
  const parts = [];
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (h) parts.push(HUNDREDS[h]);
  if (rem >= 10 && rem < 20) {
    parts.push(TEENS[rem - 10]);
  } else {
    const t = Math.floor(rem / 10);
    const o = rem % 10;
    if (t) parts.push(TENS[t]);
    if (o) parts.push(ONES[o]);
  }
  return parts.join(' و ');
}

export function numberToPersianWords(value, suffix = 'تومان') {
  const num = Math.floor(Math.abs(toNumber(value)));
  if (!num) return '';
  const groups = [];
  let temp = num;
  let idx = 0;
  while (temp > 0 && idx < SCALES.length) {
    const chunk = temp % 1000;
    if (chunk > 0) {
      const words = chunkToPersianWords(chunk);
      groups.unshift(SCALES[idx] ? `${words} ${SCALES[idx]}` : words);
    }
    temp = Math.floor(temp / 1000);
    idx += 1;
  }
  const text = groups.join(' و ');
  return suffix ? `${text} ${suffix}` : text;
}

export function money(value) {
  return `${toPersianDigits(Math.round(Number(value || 0)).toLocaleString('en-US'))} تومان`;
}

export function moneyShort(value) {
  const n = Number(value || 0);
  if (Math.abs(n) >= 1_000_000_000) {
    return `${toPersianDigits((n / 1_000_000_000).toFixed(1).replace(/\.0$/, ''))} میلیارد`;
  }
  if (Math.abs(n) >= 1_000_000) {
    return `${toPersianDigits((n / 1_000_000).toFixed(1).replace(/\.0$/, ''))} میلیون`;
  }
  return money(n);
}

export function taskUrgency(task) {
  if (task.status === 'انجام‌شده') return 'انجام‌شده';
  return dateUrgency(task.dueDate);
}

export function sortTasks(items) {
  return [...items].sort((a, b) => {
    const doneA = a.status === 'انجام‌شده' ? 1 : 0;
    const doneB = b.status === 'انجام‌شده' ? 1 : 0;
    if (doneA !== doneB) return doneA - doneB;
    if (!a.dueDate && !b.dueDate) return (b.createdAt || '').localeCompare(a.createdAt || '');
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    const cmp = a.dueDate.localeCompare(b.dueDate);
    if (cmp !== 0) return cmp;
    return (a.sessionTime || '').localeCompare(b.sessionTime || '');
  });
}

export function eventTitle(type, title) {
  return title?.trim() || type || 'رویداد پرونده';
}

export function formatSuccessFee(item) {
  if (!item) {
    return { hasSuccessFee: false, type: 'fixed', label: '۰ تومان', detail: '', estimatedAmount: 0 };
  }
  const type = item.successFeeType === 'percent' ? 'percent' : 'fixed';
  const pct = Math.max(0, Math.min(100, Number(item.successFeePercent) || 0));
  const baseVal = Math.max(0, Number(item.successFeeBaseValue) || 0);
  const fixedVal = Math.max(0, Number(item.successFee) || 0);

  if (type === 'percent' && pct > 0) {
    const pctStr = toPersianDigits(String(pct).replace(/\.0+$/, ''));
    if (baseVal > 0) {
      const est = Math.round((baseVal * pct) / 100);
      return {
        hasSuccessFee: true,
        type: 'percent',
        label: `${pctStr}٪ ارزش محکوم‌به`,
        detail: `برآورد ${money(est)} (از ${moneyShort(baseVal)})`,
        estimatedAmount: est
      };
    }
    return {
      hasSuccessFee: true,
      type: 'percent',
      label: `${pctStr}٪ از ارزش ریالی محکوم‌به`,
      detail: 'تعیین دقیق مبلغ پس از صدور یا اجرای حکم',
      estimatedAmount: 0
    };
  }

  if (fixedVal > 0) {
    return {
      hasSuccessFee: true,
      type: 'fixed',
      label: money(fixedVal),
      detail: 'مبلغ ثابت مشروط به نتیجه',
      estimatedAmount: fixedVal
    };
  }

  return { hasSuccessFee: false, type: 'fixed', label: '۰ تومان', detail: '', estimatedAmount: 0 };
}

export function financeTotals(item, transactions = []) {
  if (!item) {
    return {
      totalContract: 0,
      received: 0,
      expenses: 0,
      installments: 0,
      coCounselPaid: 0,
      coCounselShare: 0,
      coCounselRemaining: 0,
      netOwnerContract: 0,
      netOwnerReceived: 0,
      overdueInstallments: [],
      outstanding: 0,
      percentPaid: 0,
      hasContract: false,
      realizedSuccessFee: 0,
      isSuccessFeeConverted: false,
      successFeeInfo: formatSuccessFee(null),
      receiptRows: [],
      expenseRows: [],
      installmentRows: [],
      coCounselRows: []
    };
  }
  const rows = transactions.filter((tx) => tx.caseId === item.id);
  const receiptRows = rows.filter((tx) => tx.type === 'دریافت حق‌الوکاله');
  const expenseRows = rows.filter((tx) => tx.type === 'هزینه پرداختی وکیل');
  const installmentRows = rows.filter((tx) => tx.type === 'قسط توافقی / موعد پرداخت');
  const coCounselRows = rows.filter((tx) => tx.type === 'تسویه با وکیل همکار');

  const baseFee = Math.max(0, Number(item.totalFee) || 0);
  const appealFee = Math.max(0, Number(item.appealFee) || 0);
  const executionFee = Math.max(0, Number(item.executionFee) || 0);
  const realizedSuccessFee = Math.max(0, Number(item.realizedSuccessFee) || 0);
  const isSuccessFeeConverted = Boolean(item.successFeeConvertedAt || realizedSuccessFee > 0);
  const totalContract = baseFee + appealFee + executionFee + realizedSuccessFee;

  const received = Math.max(0, Number(item.paidFee) || 0) + receiptRows.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
  const expenses = Math.max(0, Number(item.courtCosts) || 0) + expenseRows.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
  const installments = installmentRows.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
  const coCounselPaid = coCounselRows.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
  const overdueInstallments = installmentRows.filter((tx) => tx.dueOn && daysUntil(tx.dueOn) < 0);

  const sharePct = Math.max(0, Math.min(100, Number(item.coCounselSharePercent) || 0));
  const fixedShare = Math.max(0, Number(item.coCounselShareAmount) || 0);
  const coCounselShare = sharePct > 0 ? Math.round((totalContract * sharePct) / 100) : fixedShare;
  const coCounselRemaining = Math.max(0, coCounselShare - coCounselPaid);
  const netOwnerContract = Math.max(0, totalContract - coCounselShare);
  const netOwnerReceived = Math.max(0, received - coCounselPaid);

  const outstanding = Math.max(0, totalContract - received);
  const percentPaid = totalContract > 0 ? Math.min(100, Math.round((received / totalContract) * 100)) : 0;
  const successFeeInfo = formatSuccessFee(item);
  const hasContract = totalContract > 0 || successFeeInfo.hasSuccessFee;

  return {
    totalContract,
    received,
    expenses,
    installments,
    coCounselPaid,
    coCounselShare,
    coCounselRemaining,
    netOwnerContract,
    netOwnerReceived,
    overdueInstallments,
    outstanding,
    percentPaid,
    hasContract,
    realizedSuccessFee,
    isSuccessFeeConverted,
    successFeeInfo,
    receiptRows,
    expenseRows,
    installmentRows,
    coCounselRows
  };
}

export function makeLegacyCase(record) {
  const now = new Date().toISOString();
  return {
    title: record.title || 'پرونده واردشده از نسخه قبلی',
    caseNumber: record.caseNumber || '', archiveNumber: record.archiveNumber || '',
    category: CATEGORIES.includes(record.category) ? record.category : 'حقوقی',
    status: record.status === 'مختومه' ? 'مختومه' : 'در جریان',
    outcome: OUTCOMES.includes(record.outcome) ? record.outcome : 'در انتظار رأی',
    clientName: record.clientName || '', clientRole: record.clientRole || '',
    opponentName: record.opponentName || '', branch: record.branch || '',
    uniqueCaseNumber: '', complexName: '', judgeName: '', opposingCounsel: '',
    coCounselName: '', coCounselSharePercent: null, coCounselShareAmount: 0,
    stage: 'بدوی',
    advanceFee: 0, successFee: 0, successFeeType: 'fixed', successFeePercent: null, successFeeBaseValue: 0, appealFee: 0, executionFee: 0,
    realizedSuccessFee: 0, successFeeConvertedAt: null,
    courtCosts: 0, taxRate: '', tags: '', checklist: [], relatedLinks: [],
    notes: record.notes || '', totalFee: Number(record.totalFee) || 0,
    paidFee: Number(record.paidFee) || 0, archivedAt: null, deletedAt: null,
    createdAt: now, updatedAt: now, legacyId: record.id || ''
  };
}

export function authError(error) {
  const code = error?.code || '';
  if (code.includes('user-not-found') || code.includes('invalid-credential') || code.includes('wrong-password')) return 'ایمیل یا گذرواژه صحیح نیست.';
  if (code.includes('invalid-email')) return 'ساختار ایمیل معتبر نیست.';
  if (code.includes('too-many-requests')) return 'تعداد تلاش‌ها زیاد بوده است؛ کمی بعد دوباره امتحان کن.';
  if (code.includes('email-already-in-use')) return 'این ایمیل قبلاً به حساب دیگری متصل شده است.';
  if (code.includes('weak-password')) return 'گذرواژه باید حداقل ۶ نویسه داشته باشد.';
  if (code.includes('credential-already-in-use')) return 'این اطلاعات ورود به حساب دیگری متصل است؛ ابتدا حساب را بررسی کن.';
  if (code.includes('unauthorized-domain')) return 'دامنه فعلی در Firebase Authentication مجاز نشده است.';
  return error?.message || 'عملیات ناموفق بود.';
}

export function exportCasesCSV(cases, transactions = []) {
  const headers = [
    'عنوان پرونده', 'موکل', 'سمت موکل', 'طرف مقابل', 'وکیل همکار', 'وکیل طرف مقابل', 'نوع پرونده',
    'مرحله', 'وضعیت', 'نتیجه', 'مرجع رسیدگی', 'قاضی', 'شماره پرونده',
    'شماره بایگانی', 'شناسه ۱۶ رقمی', 'کل قرارداد (تومان)', 'وصولی کل (تومان)', 'مانده (تومان)', 'سهم وکیل همکار (تومان)'
  ];
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = cases.map((c) => {
    const fin = financeTotals(c, transactions);
    return [
      c.title, c.clientName, c.clientRole, c.opponentName, c.coCounselName || '', c.opposingCounsel || '', c.category,
      c.stage || 'بدوی', c.status, c.outcome, c.branch, c.judgeName, c.caseNumber,
      c.archiveNumber, c.uniqueCaseNumber, fin.totalContract, fin.received, fin.outstanding, fin.coCounselShare
    ].map(escape).join(',');
  });
  const bom = '\uFEFF';
  const csv = bom + [headers.map(escape).join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `tokan-cases-export-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function splitPartyNames(value) {
  if (Array.isArray(value)) {
    return value.map((s) => String(s || '').trim()).filter(Boolean);
  }
  return String(value || '')
    .split(/[،,\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function joinPartyNames(list) {
  const unique = [];
  const seen = new Set();
  for (const raw of Array.isArray(list) ? list : splitPartyNames(list)) {
    const clean = String(raw || '').trim();
    const key = clean.replace(/\s+/g, '');
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    unique.push(clean);
  }
  return unique.join('، ');
}

export function summarizeParties(value, maxVisible = 2) {
  const list = splitPartyNames(value);
  if (!list.length) return 'ثبت نشده';
  if (list.length <= maxVisible) return list.join('، ');
  return `${list.slice(0, maxVisible).join('، ')} و ${toPersianDigits(list.length - maxVisible)} نفر دیگر`;
}


// ============================================================
// Version 1.2 — Stale Case Radar & Related Case Chain Helpers
// ============================================================

export function normalizeCaseCode(item) {
  const raw = item?.uniqueCaseNumber || item?.caseNumber || '';
  const digits = toEnglishDigits(raw).replace(/\D/g, '');
  return digits.length >= 14 ? digits : '';
}

/**
 * Identifies in-progress cases with NO new event for >= thresholdDays (default 45)
 * AND no upcoming hearing, supervision date, or open future task.
 */
export function detectStaleCases(cases = [], events = [], tasks = [], thresholdDays = 45) {
  const eventsByCase = new Map();
  for (const ev of events) {
    if (!ev?.caseId) continue;
    if (!eventsByCase.has(ev.caseId)) eventsByCase.set(ev.caseId, []);
    eventsByCase.get(ev.caseId).push(ev);
  }

  const tasksByCase = new Map();
  for (const tk of tasks) {
    if (!tk?.caseId || tk.status === 'انجام‌شده') continue;
    if (!tasksByCase.has(tk.caseId)) tasksByCase.set(tk.caseId, []);
    tasksByCase.get(tk.caseId).push(tk);
  }

  const results = [];
  for (const c of cases) {
    if (!c || c.deletedAt || c.archivedAt) continue;
    if (c.status === 'مختومه' || c.stage === 'مختومه') continue;

    // Exclude if a future hearing or supervision date is already set on the case
    const futureHearing = c.nextHearingDate && (daysUntil(c.nextHearingDate) ?? -1) >= 0;
    const futureSupervision = c.nextSupervisionDate && (daysUntil(c.nextSupervisionDate) ?? -1) >= 0;
    if (futureHearing || futureSupervision) continue;

    // Exclude if there is any open task scheduled for today or future
    const openTasks = tasksByCase.get(c.id) || [];
    const hasFutureTask = openTasks.some((t) => t.dueDate && (daysUntil(t.dueDate) ?? -1) >= 0);
    if (hasFutureTask) continue;

    // Find the most recent judicial event date
    const cEvents = (eventsByCase.get(c.id) || [])
      .filter((e) => e.occurredOn || e.createdAt)
      .sort((a, b) =>
        (b.occurredOn || b.createdAt?.slice(0, 10) || '').localeCompare(
          a.occurredOn || a.createdAt?.slice(0, 10) || ''
        )
      );

    const latestEvent = cEvents[0] || null;
    const lastActivityIso =
      latestEvent?.occurredOn ||
      latestEvent?.createdAt?.slice(0, 10) ||
      c.registeredIso ||
      c.createdAt?.slice(0, 10) ||
      '';

    if (!lastActivityIso) continue;
    const delta = daysUntil(lastActivityIso);
    if (delta === null) continue;
    const inactiveDays = Math.max(0, -delta);

    if (inactiveDays >= thresholdDays) {
      results.push({
        caseItem: c,
        inactiveDays,
        lastEventIso: lastActivityIso,
        lastEventTitle: latestEvent?.title || 'هنوز رویدادی ثبت نشده است',
        lastEventType: latestEvent?.type || 'ثبت اولیه',
        eventCount: cEvents.length,
        overdueTaskCount: openTasks.filter((t) => t.dueDate && (daysUntil(t.dueDate) ?? 0) < 0).length
      });
    }
  }

  return results.sort((a, b) => b.inactiveDays - a.inactiveDays);
}

const CHAIN_STAGE_ORDER = {
  'بدوی': 1,
  'تجدیدنظر': 2,
  'فرجام': 3,
  'اعاده دادرسی': 4,
  'اجرای احکام': 5,
  'اجرای ثبت': 5,
  'مختومه': 6
};

/**
 * Builds the complete judicial chain (بدوی ← تجدیدنظر ← اجرا / نیابت / طاری) for a case:
 * - Auto-links cases sharing the same 16-digit judicial case code (different subRow / stage).
 * - Merges bidirectional manual links stored in `relatedLinks`.
 */
export function getRelatedCaseChain(targetCase, allCases = []) {
  if (!targetCase) {
    return { fullChain: [], linkedOnly: [], autoCount: 0, manualCount: 0, sharedCode: '' };
  }

  const visibleCases = allCases.filter((c) => c && !c.deletedAt);
  const byId = new Map(visibleCases.map((c) => [c.id, c]));
  const sharedCode = normalizeCaseCode(targetCase);
  const linkMap = new Map();

  // 1. Auto-linked by shared 16-digit case number (e.g., same kelaaseh with subRow 1, 2, 3, 4)
  if (sharedCode) {
    for (const c of visibleCases) {
      if (c.id === targetCase.id) continue;
      if (normalizeCaseCode(c) === sharedCode) {
        linkMap.set(c.id, {
          caseItem: c,
          autoLinked: true,
          manualLinked: false,
          relation: c.subRow
            ? `ردیف فرعی ${toPersianDigits(c.subRow)}`
            : c.stage || 'کلاسه ۱۶ رقمی مشترک'
        });
      }
    }
  }

  // 2. Manual links from targetCase.relatedLinks
  for (const rawLink of Array.isArray(targetCase.relatedLinks) ? targetCase.relatedLinks : []) {
    const cid = typeof rawLink === 'string' ? rawLink : rawLink?.caseId;
    const rel = (typeof rawLink === 'object' && rawLink?.relation) || 'پرونده مرتبط';
    if (!cid || cid === targetCase.id || !byId.has(cid)) continue;
    const existing = linkMap.get(cid);
    if (existing) {
      existing.manualLinked = true;
      existing.relation = rel;
    } else {
      linkMap.set(cid, {
        caseItem: byId.get(cid),
        autoLinked: false,
        manualLinked: true,
        relation: rel
      });
    }
  }

  // 3. Reverse manual links (if another case links to targetCase)
  for (const other of visibleCases) {
    if (other.id === targetCase.id || !Array.isArray(other.relatedLinks)) continue;
    const found = other.relatedLinks.find(
      (rl) => (typeof rl === 'string' ? rl : rl?.caseId) === targetCase.id
    );
    if (!found) continue;
    const rel = (typeof found === 'object' && found?.relation) || 'پرونده مرتبط';
    const existing = linkMap.get(other.id);
    if (existing) {
      existing.manualLinked = true;
    } else {
      linkMap.set(other.id, {
        caseItem: other,
        autoLinked: false,
        manualLinked: true,
        relation: rel
      });
    }
  }

  const linkedOnly = [...linkMap.values()];
  const sortNode = (a, b) => {
    const stA = CHAIN_STAGE_ORDER[a.caseItem.stage || 'بدوی'] ?? 3;
    const stB = CHAIN_STAGE_ORDER[b.caseItem.stage || 'بدوی'] ?? 3;
    if (stA !== stB) return stA - stB;
    const subA = Number(toEnglishDigits(a.caseItem.subRow || '')) || 0;
    const subB = Number(toEnglishDigits(b.caseItem.subRow || '')) || 0;
    if (subA !== subB) return subA - subB;
    return (a.caseItem.createdAt || '').localeCompare(b.caseItem.createdAt || '');
  };

  linkedOnly.sort(sortNode);

  const fullChain = [
    {
      caseItem: targetCase,
      isCurrent: true,
      autoLinked: Boolean(sharedCode && linkedOnly.some((x) => x.autoLinked)),
      manualLinked: false,
      relation: targetCase.subRow
        ? `ردیف فرعی ${toPersianDigits(targetCase.subRow)}`
        : targetCase.stage || 'بدوی'
    },
    ...linkedOnly.map((x) => ({ ...x, isCurrent: false }))
  ].sort(sortNode);

  return {
    fullChain,
    linkedOnly,
    autoCount: linkedOnly.filter((x) => x.autoLinked).length,
    manualCount: linkedOnly.filter((x) => x.manualLinked).length,
    sharedCode
  };
}
