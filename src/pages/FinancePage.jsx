import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, ArrowDownToLine, BriefcaseBusiness, Check, FileSignature,
  Plus, Printer, Trash2, Users, Wallet
} from 'lucide-react';
import { formatDate, todayJalali, toPersianDigits } from '../dateUtils';
import { EMPTY_TRANSACTION, financeTotals, money, toNumber, TRANSACTION_TYPES } from '../utils/helpers';
import {
  EmptyState, Field, IconButton, JalaliDateInput, Modal, MoneyInput, StatCard, StatusPill
} from '../components/UI';

export default function FinancePage({
  cases = [],
  transactions = [],
  profile = {},
  onAddTransaction,
  onSettleInstallment,
  onDeleteTransaction,
  onOpenContractModal
}) {
  const [selected, setSelected] = useState(cases[0]?.id || '');
  const [rate, setRate] = useState('');
  const [base, setBase] = useState('');
  const [stage, setStage] = useState('بدوی');
  const [transactionOpen, setTransactionOpen] = useState(false);
  const [transactionForm, setTransactionForm] = useState(EMPTY_TRANSACTION);
  const [saving, setSaving] = useState(false);

  const item = cases.find((c) => c.id === selected) || cases[0] || null;
  const totals = useMemo(() => financeTotals(item, transactions), [item, transactions]);

  const summary = useMemo(() => {
    let totalReceived = 0;
    let totalOutstanding = 0;
    let totalExpenses = 0;
    let totalCoCounselShare = 0;
    let totalNetReceived = 0;
    const missingContractCases = [];

    for (const c of cases) {
      const f = financeTotals(c, transactions);
      totalReceived += f.received;
      totalOutstanding += f.outstanding;
      totalExpenses += f.expenses;
      totalCoCounselShare += f.coCounselShare;
      totalNetReceived += f.netOwnerReceived;
      if (!f.hasContract) missingContractCases.push(c);
    }
    return {
      totalReceived,
      totalOutstanding,
      totalExpenses,
      totalCoCounselShare,
      totalNetReceived,
      missingContractCases
    };
  }, [cases, transactions]);

  const taxBase = Math.max(0, toNumber(base));
  const taxRate = Math.max(0, Number(rate) || 0);
  const tax = taxBase > 0 && String(rate).trim() !== '' ? Math.round((taxBase * taxRate) / 100) : null;

  const ledgerRows = useMemo(
    () =>
      transactions
        .filter((tx) => tx.caseId === item?.id)
        .sort((a, b) => (b.occurredOn || '').localeCompare(a.occurredOn || '') || (b.createdAt || '').localeCompare(a.createdAt || '')),
    [transactions, item?.id]
  );

  useEffect(() => {
    if (!item) return;
    setBase(String(totals.totalContract || item.totalFee || ''));
    const fallbackRate = profile.defaultTaxRate ?? '';
    setRate(item.taxRate === null || item.taxRate === undefined || item.taxRate === '' ? String(fallbackRate) : String(item.taxRate));
    setStage(item.stage || 'بدوی');
    setTransactionForm((current) => ({ ...current, caseId: item.id }));
  }, [item?.id, item?.totalFee, item?.taxRate, item?.stage, totals.totalContract, profile.defaultTaxRate]);

  const printAccountStatement = () => {
    document.body.classList.add('print-invoice');
    const cleanup = () => document.body.classList.remove('print-invoice');
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
    window.setTimeout(cleanup, 1500);
  };

  const startTransaction = (type) => {
    if (!item) return;
    setTransactionForm({ ...EMPTY_TRANSACTION, caseId: item.id, type, dateJalali: toPersianDigits(todayJalali()) });
    setTransactionOpen(true);
  };

  const submitTransaction = async (event) => {
    event.preventDefault();
    if (!transactionForm.title?.trim()) return;
    setSaving(true);
    const success = await onAddTransaction?.(transactionForm);
    setSaving(false);
    if (success) {
      setTransactionOpen(false);
      setTransactionForm({ ...EMPTY_TRANSACTION, caseId: item?.id || '', dateJalali: toPersianDigits(todayJalali()) });
    }
  };

  const txTone = (type) => {
    if (type === 'دریافت حق‌الوکاله') return 'green';
    if (type === 'قسط توافقی / موعد پرداخت') return 'blue';
    if (type === 'تسویه با وکیل همکار') return 'neutral';
    return 'gold';
  };

  return (
    <div className="page-content">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">FINANCE, CONTRACTS & STAMP TAX</p>
          <h2>کاردکس مالی، قرارداد حق‌الوکاله و تمبر</h2>
          <p>تنظیم مستقیم قرارداد حق‌الوکاله، تقسیط خودکار در تقویم، تسهیم با وکیل همکار و صدور صورتحساب چاپی.</p>
        </div>
        {item && (
          <button type="button" className="button button-gold" onClick={() => onOpenContractModal?.(item)}>
            <FileSignature size={16} /> تنظیم / ویرایش قرارداد حق‌الوکاله
          </button>
        )}
      </section>

      <div className="stats-grid stats-grid-4">
        <StatCard
          icon={Wallet}
          label="وصولی کل دفتر"
          value={money(summary.totalReceived)}
          detail={summary.totalCoCounselShare > 0 ? `سهم خالص شما: ${money(summary.totalNetReceived)}` : undefined}
          tone="green"
        />
        <StatCard icon={Wallet} label="مطالبات باقیمانده" value={money(summary.totalOutstanding)} tone="gold" />
        <StatCard icon={ArrowDownToLine} label="هزینه‌های پرداختی وکیل" value={money(summary.totalExpenses)} tone="blue" />
        <StatCard
          icon={BriefcaseBusiness}
          label="پرونده‌های دارای قرارداد"
          value={`${toPersianDigits(cases.length - summary.missingContractCases.length)} از ${toPersianDigits(cases.length)}`}
          detail={summary.missingContractCases.length > 0 ? `${toPersianDigits(summary.missingContractCases.length)} پرونده بدون قرارداد` : 'همه پرونده‌ها دارای قراردادند'}
          tone="navy"
        />
      </div>

      {/* Quick attention strip for cases without fee contracts yet */}
      {summary.missingContractCases.length > 0 && (
        <section className="missing-contracts-bar">
          <div className="mc-head">
            <AlertCircle size={16} />
            <strong>{toPersianDigits(summary.missingContractCases.length)} پرونده هنوز قرارداد حق‌الوکاله ثبت‌شده ندارند:</strong>
          </div>
          <div className="mc-chips">
            {summary.missingContractCases.slice(0, 6).map((c) => (
              <button
                key={c.id}
                type="button"
                className={`mc-chip ${item?.id === c.id ? 'is-active' : ''}`}
                onClick={() => {
                  setSelected(c.id);
                  onOpenContractModal?.(c);
                }}
              >
                <FileSignature size={12} /> {c.title.slice(0, 34)}{c.title.length > 34 ? '…' : ''}
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="panel finance-panel">
        <div className="panel-heading">
          <div>
            <h3>کاردکس مالی پرونده</h3>
            <p>ابتدا قرارداد حق‌الوکاله را تنظیم کن، سپس واریزی‌ها، اقساط، هزینه‌ها و تسویه با همکار را ثبت نما.</p>
          </div>
          <div className="finance-actions">
            <button type="button" className="button button-gold button-small" onClick={() => onOpenContractModal?.(item)} disabled={!item}>
              <FileSignature size={14} /> تنظیم قرارداد
            </button>
            <button type="button" className="button button-primary button-small" onClick={() => startTransaction(TRANSACTION_TYPES[0])} disabled={!item}>
              <Plus size={14} /> ثبت دریافت
            </button>
            <button type="button" className="button button-outline button-small" onClick={() => startTransaction(TRANSACTION_TYPES[1])} disabled={!item}>
              <Plus size={14} /> ثبت هزینه
            </button>
            <button type="button" className="button button-outline button-small" onClick={() => startTransaction(TRANSACTION_TYPES[2])} disabled={!item}>
              <Plus size={14} /> ثبت قسط
            </button>
            {(item?.coCounselName || totals.coCounselShare > 0) && (
              <button type="button" className="button button-outline button-small" onClick={() => startTransaction(TRANSACTION_TYPES[3])} disabled={!item}>
                <Users size={14} /> تسویه همکار
              </button>
            )}
          </div>
        </div>

        <Field label="پرونده مورد بررسی">
          <select value={item?.id || ''} onChange={(e) => setSelected(e.target.value)}>
            {cases.map((c) => {
              const f = financeTotals(c, transactions);
              return (
                <option key={c.id} value={c.id}>
                  {!f.hasContract ? '⚠️ [بدون قرارداد] ' : ''}{c.title} — {c.clientName}
                </option>
              );
            })}
          </select>
        </Field>

        {item ? (
          <>
            {/* Prominent CTA when fee agreement hasn't been configured yet */}
            {!totals.hasContract && (
              <div className="no-contract-cta">
                <div>
                  <strong>قرارداد حق‌الوکاله این پرونده هنوز تعیین نشده است</strong>
                  <p>مبلغ قرارداد، پیش‌پرداخت، سهم وکیل همکار و اقساط ماهانه را همین‌جا در کمتر از یک دقیقه ثبت کن تا مانده و تقویم مالی فعال شوند.</p>
                </div>
                <button type="button" className="button button-primary" onClick={() => onOpenContractModal?.(item)}>
                  <FileSignature size={16} /> ثبت قرارداد حق‌الوکاله این پرونده
                </button>
              </div>
            )}

            <div className="finance-progress-wrap">
              <div className="finance-progress-labels">
                <span>پیشرفت وصول قرارداد</span>
                <strong>{toPersianDigits(totals.percentPaid)}٪</strong>
              </div>
              <div className="progress-track">
                <span style={{ width: `${totals.percentPaid}%` }} />
              </div>
            </div>

            <div className="finance-summary-grid">
              <div>
                <small>کل قرارداد حق‌الوکاله</small>
                <strong>{money(totals.totalContract)}</strong>
                {(Number(item.appealFee) > 0 || Number(item.executionFee) > 0 || totals.realizedSuccessFee > 0) && (
                  <small>
                    بدوی: {money(item.totalFee)}
                    {(Number(item.appealFee) > 0 || Number(item.executionFee) > 0) && ` · مراحل بعد: ${money((Number(item.appealFee) || 0) + (Number(item.executionFee) || 0))}`}
                    {totals.realizedSuccessFee > 0 && ` · شرط نتیجه محقق‌شده: ${money(totals.realizedSuccessFee)}`}
                  </small>
                )}
              </div>
              <div><small>پیش‌پرداخت توافق‌شده</small><strong>{money(item.advanceFee)}</strong></div>
              <div><small>وصولی کل (با احتساب سوابق)</small><strong className="text-green">{money(totals.received)}</strong></div>
              <div><small>مانده قابل وصول</small><strong className="text-gold">{money(totals.outstanding)}</strong></div>
              <div>
                <small>شرط نتیجه {totals.isSuccessFeeConverted ? '(تبدیل‌شده به مطالبه ✓)' : '(جداگانه)'}</small>
                <strong>{totals.isSuccessFeeConverted ? money(totals.realizedSuccessFee) : totals.successFeeInfo.label}</strong>
                {totals.successFeeInfo.detail && <small>{totals.successFeeInfo.detail}</small>}
              </div>
              <div>
                <small>اقساط زمان‌بندی‌شده</small>
                <strong>{money(totals.installments)}</strong>
                <small>{toPersianDigits(totals.overdueInstallments.length)} قسط از سررسید گذشته</small>
              </div>
              <div><small>هزینه‌های پرداختی وکیل</small><strong>{money(totals.expenses)}</strong></div>
              {(item.coCounselName || totals.coCounselShare > 0) && (
                <>
                  <div>
                    <small>سهم وکیل همکار ({item.coCounselName || 'همکار'})</small>
                    <strong className="text-gold">{money(totals.coCounselShare)}</strong>
                    <small>تسویه‌شده: {money(totals.coCounselPaid)} · مانده: {money(totals.coCounselRemaining)}</small>
                  </div>
                  <div>
                    <small>سهم خالص شما از قرارداد</small>
                    <strong className="text-green">{money(totals.netOwnerContract)}</strong>
                    <small>وصولی خالص فعلی: {money(totals.netOwnerReceived)}</small>
                  </div>
                </>
              )}
            </div>

            <div className="panel-heading ledger-heading">
              <div>
                <h3>ریز تراکنش‌های این پرونده</h3>
                <p>{toPersianDigits(ledgerRows.length)} تراکنش ثبت‌شده در ابر</p>
              </div>
              <button type="button" className="button button-outline button-small" onClick={printAccountStatement}>
                <Printer size={14} /> چاپ / ذخیره PDF صورتحساب
              </button>
            </div>

            {ledgerRows.length ? (
              <div className="table-scroll">
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>تاریخ</th>
                      <th>نوع</th>
                      <th>شرح</th>
                      <th>مبلغ</th>
                      <th>یادداشت</th>
                      <th>عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledgerRows.map((tx) => (
                      <tr key={tx.id}>
                        <td>
                          {formatDate(tx.occurredOn)}
                          {tx.dueOn && <span className="table-subline">سررسید: {formatDate(tx.dueOn)}</span>}
                        </td>
                        <td>
                          <StatusPill tone={txTone(tx.type)}>
                            {tx.type}
                          </StatusPill>
                        </td>
                        <td>{tx.title}</td>
                        <td className="num-cell">{money(tx.amount)}</td>
                        <td>{tx.note || '—'}</td>
                        <td>
                          <div className="case-table-actions">
                            {tx.type === 'قسط توافقی / موعد پرداخت' && (
                              <button type="button" className="text-icon" onClick={() => onSettleInstallment?.(tx)}>
                                ثبت وصول قسط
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
              <EmptyState
                icon={Wallet}
                title="تراکنشی ثبت نشده"
                detail="برای شروع، دریافت حق‌الوکاله، هزینه پرداختی وکیل یا قسط توافقی را ثبت کن."
              />
            )}

            {/* Print-Only Statement (strictly white-label for any lawyer's office profile) */}
            <div className="invoice-print-area" dir="rtl">
              <div className="invoice-brand">
                <div>
                  <strong>{profile.lawyerName || 'دفتر وکالت'}</strong>
                  {profile.licenseNumber && <small>شماره پروانه: {profile.licenseNumber} · {profile.barAssociation || ''}</small>}
                </div>
                <span>صورتحساب کاردکس مالی پرونده · تاریخ: {toPersianDigits(todayJalali())}</span>
              </div>
              <h2>{item.title}</h2>
              <p>موکل: {item.clientName} · طرف مقابل: {item.opponentName || 'ثبت نشده'}</p>
              <p>مرجع رسیدگی: {item.branch || 'ثبت نشده'} · شماره بایگانی: {item.archiveNumber || 'ثبت نشده'}</p>
              <div className="invoice-totals">
                <p>جمع کل قرارداد حق‌الوکاله: <b>{money(totals.totalContract)}</b></p>
                <p>پیش‌پرداخت توافقی: <b>{money(item.advanceFee)}</b></p>
                <p>وصولی ثبت‌شده: <b>{money(totals.received)}</b></p>
                <p>مانده قابل وصول: <b>{money(totals.outstanding)}</b></p>
                <p>حق‌الوکاله شرط نتیجه: <b>{totals.successFeeInfo.label}{totals.successFeeInfo.detail && totals.successFeeInfo.type === 'percent' && totals.successFeeInfo.estimatedAmount > 0 ? ` (${totals.successFeeInfo.detail})` : ''}</b></p>
                <p>هزینه پرداختی وکیل: <b>{money(totals.expenses)}</b></p>
              </div>
              <table>
                <thead>
                  <tr><th>تاریخ</th><th>نوع</th><th>شرح</th><th>مبلغ</th><th>یادداشت</th></tr>
                </thead>
                <tbody>
                  {ledgerRows
                    .filter((tx) => tx.type !== 'تسویه با وکیل همکار')
                    .map((tx) => (
                      <tr key={tx.id}>
                        <td>{formatDate(tx.occurredOn)}{tx.dueOn ? ` · سررسید ${formatDate(tx.dueOn)}` : ''}</td>
                        <td>{tx.type}</td>
                        <td>{tx.title}</td>
                        <td>{money(tx.amount)}</td>
                        <td>{tx.note || '—'}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
              <p className="invoice-footnote">
                این گزارش بر اساس اطلاعات ثبت‌شده تهیه شده و به‌تنهایی رسید بانکی مستقل محسوب نمی‌شود.
                {profile.officePhone ? ` · تلفن دفتر: ${profile.officePhone}` : ''}
              </p>
            </div>
          </>
        ) : (
          <EmptyState icon={Wallet} title="پرونده‌ای برای کاردکس مالی وجود ندارد" detail="ابتدا یک پرونده ثبت کن تا کاردکس مالی آن فعال شود." />
        )}
      </section>

      <section className="panel finance-panel">
        <div className="panel-heading">
          <div>
            <h3>محاسبه‌گر علی‌الحساب تمبر مالیاتی</h3>
            <p>مبلغ مبنا و نرخ احرازشده مطابق بخشنامه و مقررات جاری را وارد کن.</p>
          </div>
        </div>
        <div className="form-grid form-grid-3">
          <Field label="مرحله / نوع وکالت">
            <select value={stage} onChange={(e) => setStage(e.target.value)}>
              {['بدوی', 'تجدیدنظر', 'فرجام', 'کیفری', 'غیرمالی', 'اجرای احکام', 'سایر'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
          <Field label="مبنای محاسبه (تومان)">
            <MoneyInput value={base} onChange={setBase} quickChips={false} placeholder="مبلغ مبنا" />
          </Field>
          <Field label="نرخ قابل اعمال (%)">
            <input type="number" min="0" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="مثلاً ۵" />
          </Field>
        </div>
        <div className="tax-result">
          <small>{tax === null ? 'برای محاسبه، مبلغ مبنا و نرخ احرازشده را وارد کن.' : `برآورد عددی برای مرحله ${stage} بر اساس ورودی‌های بالا`}</small>
          <strong>{tax === null ? '—' : money(tax)}</strong>
        </div>
        <p className="form-warning">
          این ابزار تعرفه یا نرخ قانونی را حدس نمی‌زند؛ مبنای مشمول، نرخ، سقف و مقررات جاری باید توسط وکیل احراز شود.
        </p>
      </section>

      {transactionOpen && item && (
        <Modal elevated title={transactionForm.type} subtitle={item.title} onClose={() => setTransactionOpen(false)}>
          <form className="form-grid single-column" onSubmit={submitTransaction}>
            <Field label="نوع تراکنش">
              <select value={transactionForm.type} onChange={(e) => setTransactionForm({ ...transactionForm, type: e.target.value })}>
                {TRANSACTION_TYPES.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="شرح تراکنش *">
              <input
                required
                value={transactionForm.title}
                onChange={(e) => setTransactionForm({ ...transactionForm, title: e.target.value })}
                placeholder="مثلاً دریافت قسط اول / پرداخت هزینه کارشناسی / تسویه با همکار"
              />
            </Field>
            <Field label="مبلغ (تومان) *">
              <MoneyInput
                required
                value={transactionForm.amount}
                onChange={(v) => setTransactionForm({ ...transactionForm, amount: v })}
              />
            </Field>
            <Field label="تاریخ تراکنش (شمسی) *">
              <JalaliDateInput
                required
                value={transactionForm.dateJalali}
                onChange={(v) => setTransactionForm({ ...transactionForm, dateJalali: v })}
              />
            </Field>
            {transactionForm.type === 'قسط توافقی / موعد پرداخت' && (
              <Field label="تاریخ سررسید قسط (شمسی) *">
                <JalaliDateInput
                  required
                  quickOffsets
                  value={transactionForm.dueDateJalali}
                  onChange={(v) => setTransactionForm({ ...transactionForm, dueDateJalali: v })}
                />
              </Field>
            )}
            <Field label="توضیحات / شماره رسید">
              <textarea
                rows="3"
                value={transactionForm.note}
                onChange={(e) => setTransactionForm({ ...transactionForm, note: e.target.value })}
                placeholder="شماره پیگیری بانکی، پرداخت‌کننده یا مرجع…"
              />
            </Field>
            <div className="form-actions">
              <button type="button" className="button button-ghost" onClick={() => setTransactionOpen(false)}>
                انصراف
              </button>
              <button type="submit" className="button button-primary" disabled={saving}>
                {saving ? <span className="spinner" /> : <Check size={16} />} ثبت تراکنش
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
