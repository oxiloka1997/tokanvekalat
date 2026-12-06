import React, { useMemo, useState } from 'react';
import {
  BriefcaseBusiness, ChevronLeft, MapPin, Pencil, Phone, Plus, Search, Users, Wallet, Check
} from 'lucide-react';
import { toPersianDigits } from '../dateUtils';
import { financeTotals, money, splitPartyNames } from '../utils/helpers';
import { EmptyState, Field, Modal, StatusPill } from '../components/UI';

const EMPTY_CLIENT = { name: '', phone: '', nationalId: '', address: '', notes: '' };

export default function ClientsPage({
  cases = [],
  transactions = [],
  clientProfiles = [],
  onSaveClientProfile,
  onOpenCase
}) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_CLIENT);
  const [saving, setSaving] = useState(false);

  const directory = useMemo(() => {
    const map = new Map();
    for (const prof of clientProfiles) {
      const key = (prof.name || '').trim();
      if (!key) continue;
      map.set(key, {
        id: prof.id,
        name: key,
        phone: prof.phone || '',
        nationalId: prof.nationalId || '',
        address: prof.address || '',
        notes: prof.notes || '',
        cases: [],
        totalFee: 0,
        received: 0,
        outstanding: 0
      });
    }
    for (const c of cases) {
      if (c.deletedAt) continue;
      const clientNames = splitPartyNames(c.clients?.length ? c.clients : c.clientName);
      const fin = financeTotals(c, transactions);
      for (const key of clientNames) {
        if (!map.has(key)) {
          map.set(key, {
            id: null,
            name: key,
            phone: '',
            nationalId: '',
            address: '',
            notes: '',
            cases: [],
            totalFee: 0,
            received: 0,
            outstanding: 0
          });
        }
        const entry = map.get(key);
        entry.cases.push(c);
        entry.totalFee += Number(c.totalFee) || 0;
        entry.received += fin.received;
        entry.outstanding += fin.outstanding;
      }
    }
    const q = search.trim().toLocaleLowerCase('fa');
    return [...map.values()]
      .filter((cl) => !q || [cl.name, cl.phone, cl.nationalId, cl.address].join(' ').toLocaleLowerCase('fa').includes(q))
      .sort((a, b) => b.cases.length - a.cases.length || a.name.localeCompare(b.name, 'fa'));
  }, [cases, transactions, clientProfiles, search]);

  const openNew = () => {
    setEditing({ id: null });
    setForm(EMPTY_CLIENT);
  };

  const openEdit = (cl) => {
    setEditing(cl);
    setForm({
      name: cl.name || '',
      phone: cl.phone || '',
      nationalId: cl.nationalId || '',
      address: cl.address || '',
      notes: cl.notes || ''
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    const ok = await onSaveClientProfile?.(editing?.id || null, form);
    setSaving(false);
    if (ok) setEditing(null);
  };

  return (
    <div className="page-content">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">CLIENT DIRECTORY (CRM)</p>
          <h2>دفترچه موکلان</h2>
          <p>موکلان به‌صورت خودکار از پرونده‌ها تجمیع می‌شوند؛ می‌توانی تلفن، کد ملی و نشانی هر موکل را تکمیل کنی.</p>
        </div>
        <button type="button" className="button button-primary" onClick={openNew}>
          <Plus size={16} /> ثبت موکل جدید
        </button>
      </section>

      <div className="filter-bar">
        <div className="search-box">
          <Search size={17} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جست‌وجوی نام موکل، شماره تماس، کد/شناسه ملی یا نشانی…" />
        </div>
        <StatusPill tone="blue">{toPersianDigits(directory.length)} موکل</StatusPill>
      </div>

      {directory.length ? (
        <div className="clients-grid">
          {directory.map((cl) => (
            <article className="client-card" key={cl.name}>
              <div className="client-card-head">
                <div className="client-avatar">{cl.name.slice(0, 1)}</div>
                <div className="client-head-copy">
                  <strong>{cl.name}</strong>
                  <small>{cl.nationalId ? `کد/شناسه ملی: ${toPersianDigits(cl.nationalId)}` : 'شناسه ملی ثبت نشده'}</small>
                </div>
                <button type="button" className="button button-ghost button-small" onClick={() => openEdit(cl)}>
                  <Pencil size={13} /> تکمیل اطلاعات
                </button>
              </div>

              <div className="client-contact">
                <span><Phone size={13} /> {cl.phone ? toPersianDigits(cl.phone) : 'تلفن ثبت نشده'}</span>
                <span><MapPin size={13} /> {cl.address || 'نشانی ثبت نشده'}</span>
              </div>

              <div className="client-stats">
                <div>
                  <small><BriefcaseBusiness size={12} /> پرونده‌ها</small>
                  <strong>{toPersianDigits(cl.cases.length)} پرونده</strong>
                </div>
                <div>
                  <small><Wallet size={12} /> مانده مطالبات</small>
                  <strong className={cl.outstanding > 0 ? 'text-gold' : 'text-green'}>{money(cl.outstanding)}</strong>
                </div>
              </div>

              {cl.cases.length > 0 && (
                <div className="client-case-list">
                  {cl.cases.slice(0, 3).map((c) => (
                    <button type="button" key={c.id} className="client-case-pill" onClick={() => onOpenCase(c.id)}>
                      <span>{c.title}</span>
                      <ChevronLeft size={13} />
                    </button>
                  ))}
                  {cl.cases.length > 3 && (
                    <small className="muted">+{toPersianDigits(cl.cases.length - 3)} پرونده دیگر</small>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="panel">
          <EmptyState
            icon={Users}
            title="موکلی ثبت نشده است"
            detail="با ثبت اولین پرونده یا افزودن مستقیم موکل، فهرست موکلان دفتر اینجا ساخته می‌شود."
            action={<button type="button" className="button button-primary" onClick={openNew}><Plus size={15} /> ثبت موکل</button>}
          />
        </div>
      )}

      {editing && (
        <Modal
          title={editing.id || editing.name ? `اطلاعات موکل: ${form.name}` : 'ثبت موکل جدید'}
          subtitle="اطلاعات تماس و هویتی موکل در فضای امن حساب تو ذخیره می‌شود."
          onClose={() => setEditing(null)}
        >
          <form className="form-grid single-column" onSubmit={handleSubmit}>
            <Field label="نام و نام خانوادگی / نام شرکت *">
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="شماره تماس">
              <input dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0912..." />
            </Field>
            <Field label="کد ملی / شناسه ملی">
              <input dir="ltr" value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} />
            </Field>
            <Field label="نشانی اقامتگاه">
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </Field>
            <Field label="یادداشت‌های اختصاصی موکل">
              <textarea rows="3" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </Field>
            <div className="form-actions">
              <button type="button" className="button button-ghost" onClick={() => setEditing(null)}>انصراف</button>
              <button type="submit" className="button button-primary" disabled={saving}>
                {saving ? <span className="spinner" /> : <Check size={15} />} ذخیره اطلاعات موکل
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
