import { isValidJalaaliDate, toGregorian, toJalaali } from 'jalaali-js';

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export const JALALI_MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
];

export const WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
export const WEEKDAYS_FULL = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه'];

// Fixed Iranian official solar holidays (MM/DD)
const FIXED_SOLAR_HOLIDAYS = {
  '01/01': 'عید نوروز (روز اول)',
  '01/02': 'عید نوروز (روز دوم)',
  '01/03': 'عید نوروز (روز سوم)',
  '01/04': 'عید نوروز (روز چهارم)',
  '01/12': 'روز جمهوری اسلامی ایران',
  '01/13': 'روز طبیعت',
  '03/14': 'رحلت امام خمینی (ره)',
  '03/15': 'قیام ۱۵ خرداد',
  '11/22': 'پیروزی انقلاب اسلامی',
  '12/29': 'روز ملی شدن صنعت نفت ایران'
};

// Official Iranian lunar holidays mapped to Jalali dates (1404–1406)
// Note: Unexpected administrative closures (weather/air pollution) are not pre-scheduled.
const LUNAR_HOLIDAYS_BY_JALALI = {
  // 1404
  '1404/01/11': 'عید سعید فطر',
  '1404/01/12': 'تعطیل عید سعید فطر',
  '1404/02/04': 'شهادت امام جعفر صادق (ع)',
  '1404/03/16': 'عید سعید قربان',
  '1404/03/24': 'عید سعید غدیر خم',
  '1404/04/14': 'تاسوعای حسینی',
  '1404/04/15': 'عاشورای حسینی',
  '1404/05/23': 'اربعین حسینی',
  '1404/05/31': 'رحلت پیامبر اکرم (ص) و شهادت امام حسن (ع)',
  '1404/06/02': 'شهادت امام رضا (ع)',
  '1404/06/10': 'شهادت امام حسن عسکری (ع)',
  '1404/06/19': 'میلاد پیامبر اکرم (ص) و امام صادق (ع)',
  '1404/09/03': 'شهادت حضرت فاطمه زهرا (س)',
  '1404/10/13': 'ولادت امام علی (ع)',
  '1404/10/27': 'مبعث پیامبر اکرم (ص)',
  '1404/11/15': 'ولادت حضرت قائم (عج)',
  '1404/12/20': 'شهادت امام علی (ع)',
  // 1405
  '1405/01/25': 'شهادت امام جعفر صادق (ع)',
  '1405/03/06': 'عید سعید قربان',
  '1405/03/14': 'عید سعید غدیر خم',
  '1405/04/04': 'تاسوعای حسینی',
  '1405/04/05': 'عاشورای حسینی',
  '1405/05/13': 'اربعین حسینی',
  '1405/05/21': 'رحلت پیامبر اکرم (ص) و شهادت امام حسن (ع)',
  '1405/05/23': 'شهادت امام رضا (ع)',
  '1405/05/31': 'شهادت امام حسن عسکری (ع)',
  '1405/06/09': 'میلاد پیامبر اکرم (ص) و امام صادق (ع)',
  '1405/08/23': 'شهادت حضرت فاطمه زهرا (س)',
  '1405/10/02': 'ولادت امام علی (ع)',
  '1405/10/16': 'مبعث پیامبر اکرم (ص)',
  '1405/11/04': 'ولادت حضرت قائم (عج)',
  '1405/12/09': 'شهادت امام علی (ع)',
  '1405/12/19': 'عید سعید فطر',
  '1405/12/20': 'تعطیل عید سعید فطر',
  // 1406
  '1406/01/14': 'شهادت امام جعفر صادق (ع)',
  '1406/02/26': 'عید سعید قربان',
  '1406/03/04': 'عید سعید غدیر خم',
  '1406/03/25': 'تاسوعای حسینی',
  '1406/03/26': 'عاشورای حسینی',
  '1406/05/03': 'اربعین حسینی',
  '1406/05/11': 'رحلت پیامبر اکرم (ص) و شهادت امام حسن (ع)',
  '1406/05/13': 'شهادت امام رضا (ع)',
  '1406/05/21': 'شهادت امام حسن عسکری (ع)',
  '1406/05/30': 'میلاد پیامبر اکرم (ص) و امام صادق (ع)',
  '1406/08/12': 'شهادت حضرت فاطمه زهرا (س)',
  '1406/09/21': 'ولادت امام علی (ع)',
  '1406/10/05': 'مبعث پیامبر اکرم (ص)',
  '1406/10/23': 'ولادت حضرت قائم (عج)',
  '1406/11/28': 'شهادت امام علی (ع)',
  '1406/12/08': 'عید سعید فطر',
  '1406/12/09': 'تعطیل عید سعید فطر'
};

export function toEnglishDigits(value = '') {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)));
}

export function toPersianDigits(value = '') {
  return String(value ?? '').replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)]);
}

const pad = (value) => String(value).padStart(2, '0');

export function todayISO() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function todayJalali() {
  return isoToJalali(todayISO());
}

export function todayJalaliParts() {
  const iso = todayISO();
  const [y, m, d] = iso.split('-').map(Number);
  return toJalaali(y, m, d);
}

export function todayLongPersian() {
  const iso = todayISO();
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const faDay = (dt.getUTCDay() + 1) % 7;
  const j = toJalaali(y, m, d);
  return `${WEEKDAYS_FULL[faDay]}، ${toPersianDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]} ${toPersianDigits(j.jy)}`;
}

export function jalaliToISO(value) {
  const normalized = toEnglishDigits(value).trim().replace(/[.-]/g, '/');
  const match = normalized.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!match) return '';
  const [, year, month, day] = match.map(Number);
  if (!isValidJalaaliDate(year, month, day)) return '';
  const result = toGregorian(year, month, day);
  return `${result.gy}-${pad(result.gm)}-${pad(result.gd)}`;
}

export function isoToJalali(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const [year, month, day] = value.split('-').map(Number);
  const result = toJalaali(year, month, day);
  return `${result.jy}/${pad(result.jm)}/${pad(result.jd)}`;
}

export function jalaliMonthDays(jy, jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isValidJalaaliDate(jy, 12, 30) ? 30 : 29;
}

export function getIranHolidayReason(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const jalali = isoToJalali(iso);
  const mmdd = jalali.slice(5);
  if (LUNAR_HOLIDAYS_BY_JALALI[jalali]) return LUNAR_HOLIDAYS_BY_JALALI[jalali];
  if (FIXED_SOLAR_HOLIDAYS[mmdd]) return FIXED_SOLAR_HOLIDAYS[mmdd];
  if (dt.getUTCDay() === 5) return 'جمعه (تعطیل رسمی)';
  return '';
}

export function isIranOfficialHoliday(iso) {
  return Boolean(getIranHolidayReason(iso));
}

export function getJalaliMonthGrid(jy, jm) {
  const totalDays = jalaliMonthDays(jy, jm);
  const firstG = toGregorian(jy, jm, 1);
  const firstDate = new Date(Date.UTC(firstG.gy, firstG.gm - 1, firstG.gd));
  const firstWeekday = (firstDate.getUTCDay() + 1) % 7;
  const cells = [];
  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= totalDays; day += 1) {
    const g = toGregorian(jy, jm, day);
    const iso = `${g.gy}-${pad(g.gm)}-${pad(g.gd)}`;
    const jalali = `${jy}/${pad(jm)}/${pad(day)}`;
    const weekday = (firstWeekday + day - 1) % 7;
    const holidayReason = getIranHolidayReason(iso);
    cells.push({
      jy, jm, jd: day, iso, jalali,
      isFriday: weekday === 6,
      isHoliday: Boolean(holidayReason),
      holidayReason
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

// Adds calendar days to a Jalali date using UTC arithmetic (avoids DST shifts).
export function addJalaliDays(value, days) {
  const iso = jalaliToISO(value);
  const count = Number(days);
  if (!iso || !Number.isInteger(count)) return '';
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + count));
  const nextIso = `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  return isoToJalali(nextIso);
}

// Adds Jalali months cleanly (clamping day to valid month length for installment schedules).
export function addJalaliMonths(value, monthsToAdd) {
  const norm = toEnglishDigits(value).trim().replace(/[.-]/g, '/');
  const match = norm.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!match) return '';
  let jy = Number(match[1]);
  let jm = Number(match[2]) + Number(monthsToAdd || 0);
  const jd = Number(match[3]);
  while (jm > 12) {
    jm -= 12;
    jy += 1;
  }
  while (jm < 1) {
    jm += 12;
    jy -= 1;
  }
  const maxDay = jalaliMonthDays(jy, jm);
  const safeDay = Math.min(jd, maxDay);
  return `${jy}/${pad(jm)}/${pad(safeDay)}`;
}

/**
 * Calculates legal deadline under Articles 444 & 445 of the Iranian Civil Procedure Code.
 * - Article 445: Day of notification and day of action are excluded (+ days + 1).
 * - Article 444: If the final day falls on Friday or an official holiday, shifts to next working day.
 */
export function calculateLegalDeadline(noticeJalali, days, options = {}) {
  const { excludeNoticeAndActionDay = true } = options;
  const count = Number(days);
  const baseIso = jalaliToISO(noticeJalali);
  if (!baseIso || !Number.isInteger(count) || count < 1) return null;

  const offset = excludeNoticeAndActionDay ? count + 1 : count;
  const rawDueJalali = addJalaliDays(noticeJalali, offset);
  let cursorIso = jalaliToISO(rawDueJalali);
  let shiftedDays = 0;
  const shiftReasons = [];

  while (cursorIso && shiftedDays < 14) {
    const reason = getIranHolidayReason(cursorIso);
    if (!reason) break;
    shiftReasons.push({ date: isoToJalali(cursorIso), reason });
    const [y, m, d] = cursorIso.split('-').map(Number);
    const nextDt = new Date(Date.UTC(y, m - 1, d + 1));
    cursorIso = `${nextDt.getUTCFullYear()}-${pad(nextDt.getUTCMonth() + 1)}-${pad(nextDt.getUTCDate())}`;
    shiftedDays += 1;
  }

  return {
    noticeJalali: toEnglishDigits(noticeJalali),
    days: count,
    excludeNoticeAndActionDay,
    rawDueJalali,
    finalDueJalali: isoToJalali(cursorIso),
    finalDueIso: cursorIso,
    shiftedDays,
    shiftReasons
  };
}

export function formatDate(value, fallback = '—') {
  if (!value) return fallback;
  const jalali = isoToJalali(value);
  return jalali ? toPersianDigits(jalali) : fallback;
}

export function formatDatePretty(value, fallback = '—') {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fallback;
  const [y, m, d] = value.split('-').map(Number);
  const j = toJalaali(y, m, d);
  return `${toPersianDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]} ${toPersianDigits(j.jy)}`;
}

export function daysUntil(value) {
  if (!value) return null;
  const [y1, m1, d1] = todayISO().split('-').map(Number);
  const [y2, m2, d2] = value.split('-').map(Number);
  if (![y1, m1, d1, y2, m2, d2].every(Number.isFinite)) return null;
  const current = Date.UTC(y1, m1 - 1, d1);
  const target = Date.UTC(y2, m2 - 1, d2);
  return Math.round((target - current) / 86400000);
}

export function dateUrgency(value) {
  const days = daysUntil(value);
  if (days === null) return 'بدون موعد';
  if (days < 0) return 'عقب‌افتاده';
  if (days === 0) return 'امروز';
  if (days <= 3) return 'فوری';
  if (days <= 7) return 'نزدیک';
  return 'عادی';
}

export function formatCountdown(value) {
  const days = daysUntil(value);
  if (days === null) return 'بدون موعد';
  if (days < 0) return `${toPersianDigits(Math.abs(days))} روز گذشته`;
  if (days === 0) return 'امروز';
  if (days === 1) return 'فردا';
  return `${toPersianDigits(days)} روز مانده`;
}
