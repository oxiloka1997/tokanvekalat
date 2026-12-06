import React, { useMemo, useState } from 'react';
import {
  Archive, ChevronLeft, Download, FileUp, FolderOpen, GitBranch, LayoutGrid, List,
  Pencil, Plus, Search, Trash2, Layers
} from 'lucide-react';
import { toPersianDigits } from '../dateUtils';
import { CASE_STAGES } from '../legalSuggestions';
import { getCasePhases, inferCasePhase } from '../utils/adliranParser';
import { CATEGORIES, CASE_STATUSES, exportCasesCSV, financeTotals, getRelatedCaseChain, money, summarizeParties } from '../utils/helpers';
import { EmptyState, IconButton, StatusPill } from '../components/UI';

export default function CasesPage({
  title,
  items,
  allCases,
  events = [],
  tasks = [],
  transactions = [],
  search,
  setSearch,
  statusFilter,
  setStatusFilter,
  categoryFilter,
  setCategoryFilter,
  stageFilter,
  setStageFilter,
  onOpen,
  onCreate,
  onOpenAdliranImport,
  onEdit,
  onArchive,
  onTrash,
  view = 'list',
  setView,
  onStage
}) {
  const [dragId, setDragId] = useState(null);
  const [sortBy, setSortBy] = useState('updated');

  const chainCountById = useMemo(() => {
    const pool = allCases || items;
    const map = new Map();
    for (const c of items) {
      const ch = getRelatedCaseChain(c, pool);
      if (ch.linkedOnly.length > 0) map.set(c.id, ch.fullChain.length);
    }
    return map;
  }, [items, allCases]);

  const phaseByCaseId = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      const cEv = events.filter((e) => e.caseId === item.id);
      const cTk = tasks.filter((t) => t.caseId === item.id);
      const track = getCasePhases(item.category);
      const phId = inferCasePhase(item, cEv, cTk);
      map.set(item.id, track.find((p) => p.id === phId) || track[0]);
    }
    return map;
  }, [items, events, tasks]);

  const sortedItems = useMemo(() => {
    const arr = [...items];
    if (sortBy === 'title') return arr.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'fa'));
    if (sortBy === 'client') return arr.sort((a, b) => (a.clientName || '').localeCompare(b.clientName || '', 'fa'));
    if (sortBy === 'fee') return arr.sort((a, b) => (Number(b.totalFee) || 0) - (Number(a.totalFee) || 0));
    if (sortBy === 'outstanding') {
      return arr.sort((a, b) => financeTotals(b, transactions).outstanding - financeTotals(a, transactions).outstanding);
    }
    return arr.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  }, [items, sortBy, transactions]);

  const tableView = (
    <div className="table-scroll case-table-scroll">
      <table className="case-table">
        <thead>
          <tr>
            <th>پرونده / موکل</th>
            <th>شماره و شناسه</th>
            <th>مرجع و شعبه</th>
            <th>مرحله و موقعیت</th>
            <th>وضعیت / نتیجه</th>
            <th>مالی قرارداد</th>
            <th>عملیات</th>
          </tr>
        </thead>
        <tbody>
          {sortedItems.map((item) => {
            const fin = financeTotals(item, transactions);
            const ph = phaseByCaseId.get(item.id) || getCasePhases(item.category)[0];
            const chainLen = chainCountById.get(item.id) || 0;
            return (
              <tr key={item.id}>
                <td>
                  <div className="case-title-with-chain">
                    <button type="button" className="case-table-title" onClick={() => onOpen(item.id)}>
                      {item.title}
                    </button>
                    {chainLen > 1 && (
                      <span className="chain-badge-mini" title="عضو زنجیره پرونده‌های مرتبط">
                        <GitBranch size={11} /> زنجیره ({toPersianDigits(chainLen)})
                      </span>
                    )}
                  </div>
                  <span className="table-subline">
                    {summarizeParties(item.clientName, 2)} ({item.clientRole || '—'}) · مقابل: {summarizeParties(item.opponentName, 2)}
                  </span>
                </td>
                <td>
                  <span className="table-subline">بایگانی: {item.archiveNumber || '—'}{item.subRow ? ` · ردیف ${toPersianDigits(item.subRow)}` : ''}</span>
                  <span className="table-subline num-cell" dir="ltr">
                    {item.uniqueCaseNumber || item.caseNumber || '—'}
                  </span>
                </td>
                <td>
                  <span>{item.branch || 'مرجع ثبت نشده'}</span>
                  <span className="table-subline">
                    {item.complexName || ''}
                    {item.judgeName ? ` · قاضی ${item.judgeName}` : ''}
                  </span>
                </td>
                <td>
                  <div className="pill-stack">
                    <StatusPill tone="blue">{item.stage || 'بدوی'}</StatusPill>
                    <span className="phase-badge" style={{ background: `${ph.color}1c`, color: ph.color }}>
                      {ph.label}
                    </span>
                  </div>
                </td>
                <td>
                  <div className="pill-stack">
                    <StatusPill tone={item.status === 'مختومه' ? 'green' : 'neutral'} dot>
                      {item.status || 'در جریان'}
                    </StatusPill>
                    {item.outcome && item.outcome !== 'در انتظار رأی' && (
                      <StatusPill tone={item.outcome === 'برد' ? 'green' : item.outcome === 'باخت' ? 'red' : 'gold'}>
                        {item.outcome}
                      </StatusPill>
                    )}
                  </div>
                </td>
                <td>
                  {fin.hasContract ? (
                    <>
                      <span className="num-cell">{money(fin.totalContract)}</span>
                      <span className="table-subline">
                        وصول: {toPersianDigits(fin.percentPaid)}٪ · مانده: {money(fin.outstanding)}
                      </span>
                    </>
                  ) : (
                    <StatusPill tone="gold">بدون قرارداد مالی</StatusPill>
                  )}
                </td>
                <td>
                  <div className="case-table-actions">
                    {onEdit && (
                      <IconButton title="ویرایش" onClick={() => onEdit(item)}>
                        <Pencil size={15} />
                      </IconButton>
                    )}
                    {onArchive && (
                      <IconButton title={item.archivedAt ? 'بازگردانی از بایگانی' : 'بایگانی'} onClick={() => onArchive(item)}>
                        <Archive size={15} />
                      </IconButton>
                    )}
                    {onTrash && (
                      <IconButton title="انتقال به سطل بازیافت" danger onClick={() => onTrash(item)}>
                        <Trash2 size={15} />
                      </IconButton>
                    )}
                    <IconButton title="ورود به پرونده" onClick={() => onOpen(item.id)}>
                      <ChevronLeft size={16} />
                    </IconButton>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const cardsView = (
    <div className="case-cards-grid">
      {sortedItems.map((item) => {
        const fin = financeTotals(item, transactions);
        const ph = phaseByCaseId.get(item.id) || getCasePhases(item.category)[0];
        const chainLen = chainCountById.get(item.id) || 0;
        return (
          <article className="case-grid-card" key={item.id}>
            <div className="case-grid-head">
              <div className="pill-row">
                <StatusPill tone="blue">{item.category}</StatusPill>
                <span className="phase-badge" style={{ background: `${ph.color}1c`, color: ph.color }}>
                  {ph.short}
                </span>
                {chainLen > 1 && (
                  <span className="chain-badge-mini">
                    <GitBranch size={10} /> {toPersianDigits(chainLen)}
                  </span>
                )}
              </div>
              <StatusPill tone={item.status === 'مختومه' ? 'green' : 'neutral'} dot>
                {item.status}
              </StatusPill>
            </div>
            <button type="button" className="case-grid-title" onClick={() => onOpen(item.id)}>
              {item.title}
            </button>
            <div className="case-grid-meta">
              <span>موکل: <b>{summarizeParties(item.clientName, 2)}</b></span>
              <span>طرف مقابل: <b>{summarizeParties(item.opponentName, 2)}</b></span>
              <span>مرجع: <b>{item.branch || 'ثبت نشده'}</b></span>
            </div>
            <div className="case-grid-finance">
              <div className="progress-track">
                <span style={{ width: `${fin.percentPaid}%` }} />
              </div>
              <div className="case-grid-finance-row">
                {fin.hasContract ? (
                  <>
                    <small>وصول: {toPersianDigits(fin.percentPaid)}٪</small>
                    <small>مانده: {money(fin.outstanding)}</small>
                  </>
                ) : (
                  <small className="text-gold">قرارداد حق‌الوکاله ثبت نشده</small>
                )}
              </div>
            </div>
            <div className="case-grid-foot">
              <button type="button" className="link-button" onClick={() => onOpen(item.id)}>
                مشاهده پرونده <ChevronLeft size={14} />
              </button>
              <div className="case-table-actions">
                {onEdit && <IconButton title="ویرایش" onClick={() => onEdit(item)}><Pencil size={14} /></IconButton>}
                {onArchive && <IconButton title="بایگانی" onClick={() => onArchive(item)}><Archive size={14} /></IconButton>}
                {onTrash && <IconButton title="حذف" danger onClick={() => onTrash(item)}><Trash2 size={14} /></IconButton>}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );

  return (
    <div className="page-content">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">CASE REGISTER</p>
          <h2>{title}</h2>
          <p>مدیریت متمرکز شناسنامه قضایی، موقعیت عملیاتی پرونده، مراحل دادرسی و تراز مالی.</p>
        </div>
        <div className="row-actions">
          {onOpenAdliranImport && (
            <button type="button" className="button button-outline" onClick={onOpenAdliranImport}>
              <FileUp size={15} /> ورود از PDF عدلیران
            </button>
          )}
          {items.length > 0 && (
            <button
              type="button"
              className="button button-outline"
              onClick={() => exportCasesCSV(sortedItems, transactions)}
              title="خروجی اکسل (CSV فارسی)"
            >
              <Download size={15} /> خروجی اکسل
            </button>
          )}
          {onCreate && (
            <button type="button" className="button button-primary" onClick={onCreate}>
              <Plus size={16} /> ثبت پرونده
            </button>
          )}
        </div>
      </section>

      {setSearch && (
        <div className="filter-bar">
          <div className="search-box">
            <Search size={17} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جست‌وجوی عنوان، موکل، شناسه پرونده، بایگانی، قاضی، شعبه یا برچسب…"
            />
          </div>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="همه">همه موضوعات</option>
            {CATEGORIES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          {setStageFilter && (
            <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
              <option value="همه">همه مراحل</option>
              {CASE_STAGES.map((st) => (
                <option key={st}>{st}</option>
              ))}
            </select>
          )}
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="همه">همه وضعیت‌ها</option>
            {CASE_STATUSES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="مرتب‌سازی">
            <option value="updated">جدیدترین تغییر</option>
            <option value="title">الفبایی عنوان</option>
            <option value="client">الفبایی موکل</option>
            <option value="fee">بیشترین حق‌الوکاله</option>
            <option value="outstanding">بیشترین مانده</option>
          </select>
          {setView && (
            <div className="view-switch" role="group" aria-label="حالت نمایش">
              <button type="button" className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} title="نمای جدولی">
                <List size={15} />
              </button>
              <button type="button" className={view === 'cards' ? 'active' : ''} onClick={() => setView('cards')} title="نمای کارتی">
                <LayoutGrid size={15} />
              </button>
              <button type="button" className={view === 'kanban' ? 'active' : ''} onClick={() => setView('kanban')} title="نمای کانبان">
                <Layers size={15} />
              </button>
            </div>
          )}
        </div>
      )}

      {view === 'kanban' && setSearch ? (
        <div className="kanban-board">
          {CASE_STAGES.map((stage) => {
            const colItems = sortedItems.filter((x) => (x.stage || 'بدوی') === stage);
            return (
              <section
                className="kanban-column"
                key={stage}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  const found = sortedItems.find((x) => x.id === dragId);
                  if (found) onStage?.(found, stage);
                  setDragId(null);
                }}
              >
                <header>
                  <strong>{stage}</strong>
                  <span className="kanban-count">{toPersianDigits(colItems.length)}</span>
                </header>
                {colItems.map((item) => {
                  const ph = phaseByCaseId.get(item.id) || getCasePhases(item.category)[0];
                  return (
                    <article
                      draggable
                      onDragStart={() => setDragId(item.id)}
                      onDragEnd={() => setDragId(null)}
                      className={`kanban-card ${dragId === item.id ? 'is-dragging' : ''}`}
                      key={item.id}
                    >
                      <button type="button" onClick={() => onOpen(item.id)}>
                        <strong>{item.title}</strong>
                        <span>{item.clientName}</span>
                        <small>{item.branch || item.archiveNumber || 'شناسه ثبت نشده'}</small>
                      </button>
                      <div>
                        <span className="phase-badge" style={{ background: `${ph.color}1c`, color: ph.color }}>
                          {ph.short}
                        </span>
                        <button type="button" className="text-icon" onClick={() => onEdit?.(item)}>
                          ویرایش
                        </button>
                      </div>
                    </article>
                  );
                })}
                {!colItems.length && <div className="kanban-empty">پرونده را به اینجا بکش</div>}
              </section>
            );
          })}
        </div>
      ) : view === 'cards' && setSearch ? (
        sortedItems.length ? (
          cardsView
        ) : (
          <div className="panel">
            <EmptyState
              icon={FolderOpen}
              title="پرونده‌ای با این فیلتر یافت نشد"
              detail="فیلترها را تغییر بده یا پرونده جدید ثبت کن."
              action={onCreate && <button type="button" className="button button-primary" onClick={onCreate}>ثبت پرونده</button>}
            />
          </div>
        )
      ) : (
        <div className="panel case-list-panel">
          <div className="panel-heading">
            <div>
              <h3>فهرست پرونده‌ها</h3>
              <p>{toPersianDigits(sortedItems.length)} پرونده در این بخش</p>
            </div>
          </div>
          {sortedItems.length ? (
            tableView
          ) : (
            <EmptyState
              icon={FolderOpen}
              title="پرونده‌ای وجود ندارد"
              detail="برای شروع پرونده جدید بساز یا PDF سامانه عدلیران را آپلود کن."
              action={
                <div className="row-actions">
                  {onOpenAdliranImport && (
                    <button type="button" className="button button-primary" onClick={onOpenAdliranImport}>
                      <FileUp size={15} /> ورود از PDF عدلیران
                    </button>
                  )}
                  {onCreate && (
                    <button type="button" className="button button-outline" onClick={onCreate}>
                      <Plus size={15} /> ثبت دستی
                    </button>
                  )}
                </div>
              }
            />
          )}
        </div>
      )}
    </div>
  );
}
