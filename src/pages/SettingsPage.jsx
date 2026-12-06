import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine, Check, Copy, Download, History, Puzzle, RefreshCw, RotateCcw,
  ShieldCheck, Trash2, UserCheck
} from 'lucide-react';
import { toPersianDigits } from '../dateUtils';
import { DEFAULT_PROFILE } from '../utils/helpers';
import { BrandLogo, EmptyState, Field, StatusPill } from '../components/UI';

export function TrashPage({ items, onRestore, onPermanentDelete }) {
  return (
    <div className="page-content">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">RECYCLE BIN</p>
          <h2>سطل بازیافت</h2>
          <p>پرونده‌های منتقل‌شده به این بخش قابل بازیابی هستند و تا تأیید نهایی حذف دائمی نمی‌شوند.</p>
        </div>
      </section>
      <div className="panel">
        {items.length ? (
          <div className="case-card-list">
            {items.map((item) => (
              <article className="case-card" key={item.id}>
                <div className="case-card-main">
                  <div className="case-card-icon muted-icon">
                    <Trash2 size={19} />
                  </div>
                  <div className="case-card-copy">
                    <strong>{item.title}</strong>
                    <span>{item.clientName}</span>
                    <small>
                      انتقال به سطل:{' '}
                      {item.deletedAt ? toPersianDigits(new Date(item.deletedAt).toLocaleDateString('fa-IR')) : 'نامشخص'}
                    </small>
                  </div>
                </div>
                <div className="row-actions">
                  <button type="button" className="button button-outline button-small" onClick={() => onRestore(item)}>
                    <RotateCcw size={14} /> بازیابی
                  </button>
                  {onPermanentDelete && (
                    <button type="button" className="button button-ghost button-small danger-text" onClick={() => onPermanentDelete(item)}>
                      <Trash2 size={14} /> حذف دائمی
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Trash2}
            title="سطل بازیافت خالی است"
            detail="پرونده‌هایی که حذف می‌شوند ابتدا به این بخش منتقل می‌گردند تا امکان بازیابی داشته باشند."
          />
        )}
      </div>
    </div>
  );
}

export default function SettingsPage({
  user,
  profile = DEFAULT_PROFILE,
  onSaveProfile,
  onExport,
  onImport,
  onMigrate,
  importing,
  audit = [],
  upgradeEmail,
  setUpgradeEmail,
  upgradePassword,
  setUpgradePassword,
  onUpgrade,
  onCopyText
}) {
  const [profileForm, setProfileForm] = useState(DEFAULT_PROFILE);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setProfileForm({ ...DEFAULT_PROFILE, ...profile });
  }, [profile]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    await onSaveProfile?.(profileForm);
    setSavingProfile(false);
  };

  return (
    <div className="page-content">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">OFFICE PROFILE, BACKUP & SECURITY</p>
          <h2>تنظیمات دفتر و پشتیبان‌گیری</h2>
          <p>تنظیم مشخصات وکیل برای لوایح و صورتحساب‌ها، تهیه نسخه پشتیبان و مهاجرت داده‌های قبلی.</p>
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3><UserCheck size={16} className="inline-ico" /> پروفایل وکیل و دفتر وکالت</h3>
            <p>این اطلاعات به‌صورت خودکار در امضای لوایح و سربرگ صورتحساب‌های مالی درج می‌شود.</p>
          </div>
        </div>
        <form className="form-grid" onSubmit={handleProfileSave}>
          <Field label="نام و نام خانوادگی وکیل">
            <input
              value={profileForm.lawyerName}
              onChange={(e) => setProfileForm({ ...profileForm, lawyerName: e.target.value })}
              placeholder="مثلاً: سعید وزیری"
            />
          </Field>
          <Field label="شماره پروانه وکالت">
            <input
              dir="ltr"
              value={profileForm.licenseNumber}
              onChange={(e) => setProfileForm({ ...profileForm, licenseNumber: e.target.value })}
              placeholder="شماره پروانه"
            />
          </Field>
          <Field label="کانون / مرکز وکلا">
            <input
              value={profileForm.barAssociation}
              onChange={(e) => setProfileForm({ ...profileForm, barAssociation: e.target.value })}
              placeholder="مثلاً: کانون وکلای دادگستری استان هرمزگان"
            />
          </Field>
          <Field label="تلفن دفتر">
            <input
              dir="ltr"
              value={profileForm.officePhone}
              onChange={(e) => setProfileForm({ ...profileForm, officePhone: e.target.value })}
              placeholder="076-..."
            />
          </Field>
          <Field label="نرخ پیش‌فرض تمبر (%)">
            <input
              type="number"
              min="0"
              step="0.01"
              value={profileForm.defaultTaxRate}
              onChange={(e) => setProfileForm({ ...profileForm, defaultTaxRate: e.target.value })}
              placeholder="اختیاری"
            />
          </Field>
          <Field label="نشانی دفتر">
            <input
              value={profileForm.officeAddress}
              onChange={(e) => setProfileForm({ ...profileForm, officeAddress: e.target.value })}
              placeholder="نشانی دفتر وکالت"
            />
          </Field>
          <div className="form-actions field-full">
            <button type="submit" className="button button-primary" disabled={savingProfile}>
              {savingProfile ? <span className="spinner" /> : <Check size={16} />} ذخیره پروفایل وکیل
            </button>
          </div>
        </form>
      </section>

      <section className="settings-grid">
        <div className="panel settings-panel">
          <div className="settings-icon"><ShieldCheck size={20} /></div>
          <h3>حساب کاربری و امنیت دسترسی</h3>
          <p className="muted">تمامی پرونده‌ها، لوایح و کاردکس‌های مالی به‌طور کامل با شناسه حساب کاربری ایزوله می‌شوند.</p>
          <div className="account-row">
            <span>حساب فعال</span>
            <strong>{user.email || 'حساب ناشناس قدیمی'}</strong>
          </div>
          <div className="account-row">
            <span>وضعیت احراز هویت</span>
            <StatusPill tone={user.isAnonymous ? 'gold' : 'green'}>
              {user.isAnonymous ? 'ناشناس (قدیمی)' : 'احرازشده'}
            </StatusPill>
          </div>
          {user.isAnonymous && (
            <div className="legacy-upgrade">
              <strong>ارتقای حساب قدیمی</strong>
              <p>برای حفظ UID و دسترسی به داده‌های نسخه قبلی، این حساب را به ایمیل و گذرواژه متصل کن.</p>
              <form onSubmit={onUpgrade} className="form-grid single-column">
                <Field label="ایمیل جدید">
                  <input type="email" value={upgradeEmail} onChange={(e) => setUpgradeEmail(e.target.value)} required />
                </Field>
                <Field label="گذرواژه (حداقل ۶ نویسه)">
                  <input type="password" value={upgradePassword} onChange={(e) => setUpgradePassword(e.target.value)} minLength="6" required />
                </Field>
                <button type="submit" className="button button-primary">اتصال ایمیل به حساب قدیمی</button>
              </form>
            </div>
          )}
        </div>

        <div className="panel settings-panel">
          <div className="settings-icon gold-settings"><ArrowDownToLine size={20} /></div>
          <h3>پشتیبان‌گیری و بازیابی (نسخه‌های ۲ تا ۵)</h3>
          <p className="muted">خروجی JSON کامل از پرونده‌ها، اقدامات، رویدادها، تراکنش‌ها، موکلان، لوایح ذخیره‌شده و پروفایل.</p>
          <button type="button" className="button button-primary button-block" onClick={onExport}>
            <Download size={17} /> دریافت فایل پشتیبان کامل
          </button>
          <label className="button button-outline button-block import-button">
            <ArrowDownToLine size={17} /> {importing ? 'در حال بازیابی…' : 'بازیابی از فایل پشتیبان'}
            <input type="file" accept="application/json,.json" onChange={onImport} disabled={importing} />
          </label>
          <div className="settings-hint">
            فایل پشتیبان رمزنگاری‌شده نیست؛ آن را در محل امن و خارج از مخازن عمومی نگهداری کن.
          </div>
        </div>

        <div className="panel settings-panel">
          <div className="settings-icon blue-settings"><RefreshCw size={20} /></div>
          <h3>مهاجرت از نسخه قدیمی</h3>
          <p className="muted">
            اگر پرونده‌های قبلی در مسیر <code>artifacts/.../legal_cases</code> و با همین شناسه کاربری ذخیره شده‌اند، آن‌ها را منتقل کن.
          </p>
          <button type="button" className="button button-outline button-block" onClick={onMigrate} disabled={importing}>
            {importing ? <span className="spinner" /> : <RefreshCw size={16} />} انتقال پرونده‌های نسخه قبلی
          </button>
          <div className="settings-hint">
            داده‌های قدیمی حذف نمی‌شوند و پرونده‌های نمونه اولیه بدون تغییر نادیده گرفته می‌شوند.
          </div>
        </div>

        <div className="panel settings-panel audit-panel">
          <div className="settings-icon"><History size={20} /></div>
          <h3>سوابق فعالیت اخیر</h3>
          <p className="muted">آخرین تغییرات ثبت‌شده در فضای کاری تو.</p>
          {audit.length ? (
            <div className="audit-list">
              {audit.slice(0, 10).map((item) => (
                <div className="audit-item" key={item.id}>
                  <span className="audit-dot" />
                  <div>
                    <strong>{item.action}: {item.title}</strong>
                    <small>{item.createdAt ? toPersianDigits(new Date(item.createdAt).toLocaleString('fa-IR')) : ''}</small>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">هنوز فعالیتی ثبت نشده است.</p>
          )}
        </div>
      </section>

      <section className="panel extension-guide-card">
        <div className="extension-guide-head">
          <div className="settings-icon gold-settings" style={{ marginBottom: 0 }}>
            <Puzzle size={20} />
          </div>
          <div>
            <h3>افزونه تک‌کلیک کروم و اج (بدون نیاز به دانلود PDF)</h3>
            <p>پس از نصب پوشه <code>tokan-extension</code> از بخش <code>Extensions ← Load unpacked</code>، نشانی زیر را یک بار داخل افزونه وارد کن تا هر صفحه روند کار عدل ایران با یک کلیک وارد توکان شود.</p>
          </div>
        </div>
        <div className="extension-origin-row">
          <code dir="ltr">{typeof window !== 'undefined' ? window.location.origin : ''}</code>
          <button
            type="button"
            className="button button-outline button-small"
            onClick={() => onCopyText?.(window.location.origin, 'نشانی پنل توکان کپی شد — در کادر نشانی افزونه Paste کن.')}
          >
            <Copy size={14} /> کپی نشانی پنل برای افزونه
          </button>
        </div>
      </section>

      <section className="panel about-system-card">
        <div className="about-system-brand">
          <BrandLogo variant="auto" size="md" layout="horizontal" />
          <div className="about-system-copy">
            <strong>سامانه هوشمند مدیریت دفتر وکالت توکان وکالت</strong>
            <p>نسخه ۱.۳ · افزونه تک‌کلیک کروم/اج، هویت بصری برداری جدید، رادار پرونده‌های راکد، زنجیره کارها و پیوند پرونده‌ها</p>
          </div>
        </div>
        <div className="about-system-credit">
          <span>طراحی و توسعه توسط</span>
          <strong>سعید وزیری</strong>
        </div>
      </section>

      <div className="security-explainer">
        <ShieldCheck size={19} />
        <div>
          <strong>تضمین امنیت فضای کاری</strong>
          <p>
            دسترسی به داده‌ها از طریق Firebase Authentication و قوانین <code>firestore.rules</code> فقط برای صاحب همان UID محدود شده است.
            رمز شخصی ثنا هرگز در سامانه ذخیره نمی‌شود.
          </p>
        </div>
      </div>
    </div>
  );
}
