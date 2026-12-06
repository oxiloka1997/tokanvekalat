import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, BriefcaseBusiness, CalendarDays, Check, CheckCircle2,
  ChevronLeft, ChevronRight, FolderOpen, KeyRound, LockKeyhole, Mail,
  Search, ShieldCheck, Users, X, Bell, Plus, FileText, Wallet, Settings, BarChart3, FileUp
} from 'lucide-react';
import {
  addJalaliDays, getJalaliMonthGrid, JALALI_MONTHS, jalaliToISO,
  todayISO, todayJalali, todayJalaliParts, toEnglishDigits, toPersianDigits,
  WEEKDAYS_SHORT
} from '../dateUtils';
import { formatNumberWithCommas, numberToPersianWords, toNumber } from '../utils/helpers';

export function TokanEmblem({ size = 40, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`tokan-emblem-svg ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="tokanEmblemBg" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#173054" />
          <stop offset="100%" stopColor="#0b1729" />
        </linearGradient>
        <linearGradient id="tokanEmblemGold" x1="14" y1="12" x2="50" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#efd492" />
          <stop offset="52%" stopColor="#cfa352" />
          <stop offset="100%" stopColor="#b48636" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="15" fill="url(#tokanEmblemBg)" />
      <rect x="3.5" y="3.5" width="57" height="57" rx="13.5" stroke="#d9b468" strokeOpacity="0.38" strokeWidth="1.5" />
      <rect x="12" y="13" width="40" height="7.5" rx="2.6" fill="url(#tokanEmblemGold)" />
      <rect x="17" y="22.5" width="30" height="3" rx="1.4" fill="#f3dca4" fillOpacity="0.92" />
      <rect x="21" y="28" width="5.4" height="17.5" rx="2" fill="url(#tokanEmblemGold)" />
      <rect x="29.3" y="28" width="5.4" height="17.5" rx="2" fill="#f6e3b4" />
      <rect x="37.6" y="28" width="5.4" height="17.5" rx="2" fill="url(#tokanEmblemGold)" />
      <rect x="17.5" y="48" width="29" height="4.8" rx="2" fill="url(#tokanEmblemGold)" />
    </svg>
  );
}

export function BrandLogo({
  variant = 'light',
  size = 'md',
  layout = 'horizontal',
  subtitle = 'TOKAN VEKALAT',
  className = ''
}) {
  const emblemPx = size === 'lg' ? 56 : size === 'sm' ? 38 : 44;
  return (
    <div
      className={`brand-lockup brand-lockup-${variant} brand-lockup-${size} brand-lockup-${layout} ${className}`}
      aria-label="توکان وکالت"
    >
      <TokanEmblem size={emblemPx} />
      <div className="brand-lockup-text">
        <strong className="brand-lockup-fa">توکان وکالت</strong>
        {subtitle && <span className="brand-lockup-en">{subtitle}</span>}
      </div>
    </div>
  );
}

export function MoneyInput({
  value,
  onChange,
  placeholder = 'مثلاً ۱۰۰,۰۰۰,۰۰۰',
  required = false,
  quickChips = true,
  hasError = false,
  inputRef = null
}) {
  const numVal = toNumber(value);
  const formatted = numVal > 0 ? formatNumberWithCommas(numVal) : '';
  const words = numVal > 0 ? numberToPersianWords(numVal, 'تومان') : '';

  const handleChange = (e) => {
    const digits = toEnglishDigits(e.target.value).replace(/[^\d]/g, '');
    onChange(digits);
  };

  const multiplyMillion = () => {
    if (numVal > 0 && numVal < 10000) {
      onChange(String(numVal * 1_000_000));
    } else if (!numVal) {
      onChange('10000000');
    }
  };

  const addAmount = (delta) => {
    onChange(String(numVal + delta));
  };

  return (
    <div className="money-input-wrap">
      <div className="money-input-row">
        <input
          ref={inputRef}
          dir="ltr"
          inputMode="numeric"
          className={`money-input-field ${hasError ? 'is-invalid' : ''}`}
          value={formatted}
          onChange={handleChange}
          placeholder={placeholder}
          required={required}
          aria-invalid={hasError || undefined}
        />
        <span className="money-unit">تومان</span>
      </div>
      {words && <div className="money-words">{words}</div>}
      {quickChips && (
        <div className="money-quick-chips">
          {numVal > 0 && numVal < 10000 && (
            <button type="button" className="money-chip money-chip-accent" onClick={multiplyMillion}>
              × ۱ میلیون ({toPersianDigits(numVal)} میلیون)
            </button>
          )}
          <button type="button" className="money-chip" onClick={() => addAmount(5_000_000)}>+ ۵ میلیون</button>
          <button type="button" className="money-chip" onClick={() => addAmount(10_000_000)}>+ ۱۰ میلیون</button>
          <button type="button" className="money-chip" onClick={() => addAmount(50_000_000)}>+ ۵۰ میلیون</button>
          {numVal > 0 && (
            <button type="button" className="money-chip money-chip-clear" onClick={() => onChange('0')}>
              صفر
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function ScaleMark({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v18" />
      <path d="M5 7h14" />
      <path d="M7 7l-3.5 7h7L7 7Z" />
      <path d="M17 7l-3.5 7h7L17 7Z" />
      <path d="M8 21h8" />
    </svg>
  );
}

export function IconButton({ title, onClick, children, danger = false, disabled = false, active = false }) {
  return (
    <button
      className={`icon-button ${danger ? 'danger' : ''} ${active ? 'is-active' : ''}`}
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

export function StatusPill({ children, tone = 'neutral', dot = false }) {
  return (
    <span className={`pill pill-${tone}`}>
      {dot && <i className="pill-dot" />}
      {children}
    </span>
  );
}

export function Modal({ title, subtitle, onClose, children, wide = false, xwide = false, elevated = false }) {
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div
      className={`modal-backdrop ${elevated ? 'modal-backdrop-elevated' : ''}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={`modal ${wide ? 'modal-wide' : ''} ${xwide ? 'modal-xwide' : ''}`}
        role="dialog"
        aria-modal="true"
      >
        <header className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <IconButton title="بستن" onClick={onClose}>
            <X size={19} />
          </IconButton>
        </header>
        <div className="modal-body">{children}</div>
      </section>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'تأیید', cancelLabel = 'انصراف', danger = false, onConfirm, onCancel }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;
  return (
    <div
      className="modal-backdrop confirm-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel?.();
      }}
    >
      <section className="modal confirm-modal" role="alertdialog" aria-modal="true">
        <div className="confirm-body">
          <div className={`confirm-icon ${danger ? 'confirm-icon-danger' : ''}`}>
            <AlertCircle size={24} />
          </div>
          <h3>{title}</h3>
          <p>{message}</p>
        </div>
        <div className="confirm-actions">
          <button type="button" className="button button-ghost" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`button ${danger ? 'button-danger' : 'button-primary'}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}

export function Field({ label, children, hint, full = false }) {
  return (
    <label className={`field ${full ? 'field-full' : ''}`}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function StatCard({ icon: Icon, label, value, detail, tone = 'navy', onClick }) {
  const Tag = onClick ? 'button' : 'article';
  return (
    <Tag className={`stat-card ${onClick ? 'stat-card-clickable' : ''}`} onClick={onClick} type={onClick ? 'button' : undefined}>
      <div className={`stat-icon tone-${tone}`}>
        <Icon size={20} />
      </div>
      <div className="stat-copy">
        <span>{label}</span>
        <strong>{value}</strong>
        {detail && <small>{detail}</small>}
      </div>
    </Tag>
  );
}

export function EmptyState({ icon: Icon = FolderOpen, title, detail, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Icon size={26} />
      </div>
      <strong>{title}</strong>
      <p>{detail}</p>
      {action}
    </div>
  );
}

export function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div className={`toast toast-${toast.type || 'success'}`} role="status">
      <span className="toast-ico">
        {toast.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
      </span>
      <span className="toast-msg">{toast.message}</span>
    </div>
  );
}

export function JalaliDateInput({ value, onChange, placeholder = '۱۴۰۵/۰۸/۱۲', required = false, quickOffsets = false }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const todayParts = useMemo(() => todayJalaliParts(), []);
  const [viewYear, setViewYear] = useState(todayParts.jy);
  const [viewMonth, setViewMonth] = useState(todayParts.jm);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const norm = toEnglishDigits(value || '').trim().replace(/[.-]/g, '/');
    const match = norm.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
    if (match) {
      const jy = Number(match[1]);
      const jm = Number(match[2]);
      if (jy >= 1350 && jy <= 1450 && jm >= 1 && jm <= 12) {
        setViewYear(jy);
        setViewMonth(jm);
      }
    }
  }, [open, value]);

  const cells = useMemo(() => getJalaliMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const selectedIso = jalaliToISO(value || '');
  const currentTodayIso = todayISO();

  const prevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };
  const nextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="jalali-picker" ref={wrapperRef}>
      <div className="jalali-input-row">
        <input
          dir="ltr"
          className="date-input"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
        />
        <button
          type="button"
          className="jalali-trigger"
          title="انتخاب از تقویم شمسی"
          onClick={() => setOpen((v) => !v)}
        >
          <CalendarDays size={16} />
        </button>
      </div>
      {open && (
        <div className="jalali-popover">
          <div className="jalali-pop-head">
            <button type="button" className="icon-button" onClick={prevMonth} title="ماه قبل">
              <ChevronRight size={15} />
            </button>
            <strong>
              {JALALI_MONTHS[viewMonth - 1]} {toPersianDigits(viewYear)}
            </strong>
            <button type="button" className="icon-button" onClick={nextMonth} title="ماه بعد">
              <ChevronLeft size={15} />
            </button>
          </div>
          <div className="jalali-weekdays">
            {WEEKDAYS_SHORT.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="jalali-days">
            {cells.map((cell, idx) =>
              cell ? (
                <button
                  key={cell.iso}
                  type="button"
                  className={`jalali-day ${cell.iso === selectedIso ? 'is-selected' : ''} ${cell.iso === currentTodayIso ? 'is-today' : ''} ${cell.isHoliday ? 'is-friday' : ''}`}
                  title={cell.holidayReason || undefined}
                  onClick={() => {
                    onChange(toPersianDigits(cell.jalali));
                    setOpen(false);
                  }}
                >
                  {toPersianDigits(cell.jd)}
                </button>
              ) : (
                <span key={`empty-${idx}`} className="jalali-empty" />
              )
            )}
          </div>
          <div className="jalali-pop-foot">
            <button
              type="button"
              className="jalali-quick"
              onClick={() => {
                onChange(toPersianDigits(todayJalali()));
                setOpen(false);
              }}
            >
              امروز
            </button>
            {quickOffsets && (
              <>
                <button
                  type="button"
                  className="jalali-quick"
                  onClick={() => {
                    onChange(toPersianDigits(addJalaliDays(todayJalali(), 7)));
                    setOpen(false);
                  }}
                >
                  +۷ روز
                </button>
                <button
                  type="button"
                  className="jalali-quick"
                  onClick={() => {
                    onChange(toPersianDigits(addJalaliDays(todayJalali(), 10)));
                    setOpen(false);
                  }}
                >
                  +۱۰ روز
                </button>
                <button
                  type="button"
                  className="jalali-quick"
                  onClick={() => {
                    onChange(toPersianDigits(addJalaliDays(todayJalali(), 20)));
                    setOpen(false);
                  }}
                >
                  +۲۰ روز
                </button>
              </>
            )}
            {value && (
              <button
                type="button"
                className="jalali-quick jalali-clear"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
              >
                پاک
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function CommandPalette({ open, onClose, cases, tasks, clients, onOpenCase, onNavigate, onCreateCase, onOpenAdliranImport }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const q = query.trim().toLocaleLowerCase('fa');

  const matchedCases = useMemo(() => {
    if (!open) return [];
    const list = cases.filter((c) => !c.deletedAt);
    if (!q) return list.slice(0, 5);
    return list
      .filter((c) =>
        [c.title, c.clientName, c.opponentName, c.caseNumber, c.archiveNumber, c.uniqueCaseNumber, c.branch, c.judgeName]
          .join(' ')
          .toLocaleLowerCase('fa')
          .includes(q)
      )
      .slice(0, 6);
  }, [cases, q, open]);

  const matchedTasks = useMemo(() => {
    if (!open || !q) return [];
    return tasks
      .filter((t) => t.status !== 'انجام‌شده' && [t.title, t.statutoryBasis, t.taskType].join(' ').toLocaleLowerCase('fa').includes(q))
      .slice(0, 5);
  }, [tasks, q, open]);

  const matchedClients = useMemo(() => {
    if (!open || !q) return [];
    return clients
      .filter((cl) => [cl.name, cl.phone, cl.nationalId].join(' ').toLocaleLowerCase('fa').includes(q))
      .slice(0, 4);
  }, [clients, q, open]);

  if (!open) return null;

  const quickCommands = [
    { label: 'ورود خودکار پرونده از PDF عدلیران', icon: FileUp, run: () => { onClose(); onOpenAdliranImport?.(); } },
    { label: 'ثبت پرونده جدید (دستی)', icon: Plus, run: () => { onClose(); onCreateCase(); } },
    { label: 'آمار، چارت‌ها و آنالیز دفتر', icon: BarChart3, run: () => { onClose(); onNavigate('analytics'); } },
    { label: 'رفتن به تقویم جامع شمسی', icon: CalendarDays, run: () => { onClose(); onNavigate('calendar'); } },
    { label: 'رفتن به دفترچه موکلان', icon: Users, run: () => { onClose(); onNavigate('clients'); } },
    { label: 'رفتن به استودیوی لوایح', icon: FileText, run: () => { onClose(); onNavigate('drafts'); } },
    { label: 'رفتن به کاردکس مالی و تمبر', icon: Wallet, run: () => { onClose(); onNavigate('finance'); } },
    { label: 'تنظیمات و پشتیبان‌گیری', icon: Settings, run: () => { onClose(); onNavigate('settings'); } }
  ].filter((cmd) => !q || cmd.label.toLocaleLowerCase('fa').includes(q));

  return (
    <div className="modal-backdrop cmd-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="cmd-palette" role="dialog" aria-modal="true" aria-label="جست‌وجوی سریع">
        <div className="cmd-search">
          <Search size={18} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جست‌وجوی سریع پرونده، موکل، شناسه ۱۶ رقمی، شعبه، اقدام یا دستور…"
          />
          <kbd>ESC</kbd>
        </div>
        <div className="cmd-results">
          {matchedCases.length > 0 && (
            <div className="cmd-group">
              <div className="cmd-group-title">پرونده‌ها</div>
              {matchedCases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    onClose();
                    onOpenCase(c.id);
                  }}
                >
                  <BriefcaseBusiness size={16} />
                  <div className="cmd-item-copy">
                    <strong>{c.title}</strong>
                    <small>{c.clientName} · {c.branch || 'مرجع ثبت نشده'}</small>
                  </div>
                  <StatusPill tone="blue">{c.stage || 'بدوی'}</StatusPill>
                </button>
              ))}
            </div>
          )}

          {matchedTasks.length > 0 && (
            <div className="cmd-group">
              <div className="cmd-group-title">اقدامات و مواعد</div>
              {matchedTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    onClose();
                    if (t.caseId) onOpenCase(t.caseId);
                    else onNavigate('actions');
                  }}
                >
                  <Bell size={16} />
                  <div className="cmd-item-copy">
                    <strong>{t.title}</strong>
                    <small>{t.taskType || 'اقدام'}</small>
                  </div>
                </button>
              ))}
            </div>
          )}

          {matchedClients.length > 0 && (
            <div className="cmd-group">
              <div className="cmd-group-title">موکلان</div>
              {matchedClients.map((cl) => (
                <button
                  key={cl.name}
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    onClose();
                    onNavigate('clients');
                  }}
                >
                  <Users size={16} />
                  <div className="cmd-item-copy">
                    <strong>{cl.name}</strong>
                    <small>{cl.phone || `${toPersianDigits(cl.caseCount)} پرونده`}</small>
                  </div>
                </button>
              ))}
            </div>
          )}

          {quickCommands.length > 0 && (
            <div className="cmd-group">
              <div className="cmd-group-title">دسترسی سریع</div>
              {quickCommands.map((cmd) => {
                const Icon = cmd.icon;
                return (
                  <button key={cmd.label} type="button" className="cmd-item" onClick={cmd.run}>
                    <Icon size={16} />
                    <div className="cmd-item-copy">
                      <strong>{cmd.label}</strong>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {!matchedCases.length && !matchedTasks.length && !matchedClients.length && !quickCommands.length && (
            <div className="cmd-empty">نتیجه‌ای برای «{query}» یافت نشد.</div>
          )}
        </div>
      </section>
    </div>
  );
}

export function SetupScreen() {
  return (
    <main className="setup-screen" dir="rtl">
      <div className="setup-card">
        <div className="auth-logo-box setup-logo-box">
          <BrandLogo variant="light" size="md" layout="horizontal" />
        </div>
        <p className="eyebrow">TOKAN VEKALAT · V1.3</p>
        <h1>پیکربندی اتصال امن Firebase</h1>
        <p>
          برای حفاظت از اطلاعات محرمانه موکلان، توکان وکالت بدون اتصال احراز هویت و پایگاه داده ابری اجرا نمی‌شود.
        </p>
        <ol>
          <li>در ریشه پروژه (کنار <code>package.json</code>) فایل <code>.env.local</code> بساز.</li>
          <li>۶ مقدار <code>VITE_FIREBASE_*</code> را از Firebase Console وارد کن.</li>
          <li>قوانین موجود در <code>firestore.rules</code> را در تب Rules پایگاه داده منتشر کن.</li>
          <li>سرور توسعه را با <code>npm run dev</code> مجدداً اجرا کن.</li>
        </ol>
        <div className="setup-note">
          <ShieldCheck size={18} />
          نسخه ۱.۳ کاملاً از همان متغیرهای محیطی و قواعد امنیتی Firebase پشتیبانی می‌کند و داده‌های قبلی را حفظ می‌نماید.
        </div>
      </div>
    </main>
  );
}

export function LoginScreen({ onLogin, onReset, busy, toast }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');

  const handleReset = () => {
    if (!email.trim()) {
      setLocalError('برای ارسال لینک بازیابی، ابتدا آدرس ایمیل خود را وارد کن.');
      return;
    }
    setLocalError('');
    onReset(email.trim());
  };

  return (
    <main className="auth-screen" dir="rtl">
      <div className="auth-decoration decoration-one" />
      <div className="auth-decoration decoration-two" />
      <section className="auth-card">
        <div className="auth-logo-box">
          <BrandLogo variant="light" size="lg" layout="stacked" />
        </div>
        <p className="eyebrow">TOKAN VEKALAT · V1.3</p>
        <h1>ورود به دفتر کار دیجیتال</h1>
        <p className="auth-subtitle">
          مدیریت یکپارچه پرونده‌ها، تقویم شمسی، مواعد قضایی، مالی و تنظیم لوایح
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setLocalError('');
            onLogin(email.trim(), password);
          }}
          className="auth-form"
        >
          <Field label="ایمیل وکیل">
            <div className="input-with-icon">
              <Mail size={17} />
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@example.com"
                autoComplete="username"
                required
              />
            </div>
          </Field>
          <Field label="گذرواژه">
            <div className="input-with-icon">
              <KeyRound size={17} />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="گذرواژه حساب"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="text-icon"
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? 'پنهان' : 'نمایش'}
              </button>
            </div>
          </Field>
          {localError && <div className="auth-inline-error">{localError}</div>}
          <button className="button button-primary button-block" disabled={busy}>
            {busy ? <span className="spinner" /> : <LockKeyhole size={17} />}
            ورود امن به سامانه
          </button>
        </form>
        <button type="button" className="link-button reset-link" onClick={handleReset}>
          فراموشی گذرواژه
        </button>
        <div className="auth-foot">
          <ShieldCheck size={15} />
          <span>فضای کاری هر حساب کاملاً ایزوله و مبتنی بر احراز هویت ابری است.</span>
        </div>
        <div className="creator-credit-login">طراحی و توسعه توسط <strong>سعید وزیری</strong></div>
        {toast && <Toast toast={toast} />}
      </section>
    </main>
  );
}
