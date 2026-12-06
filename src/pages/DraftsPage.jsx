import React, { useEffect, useState } from 'react';
import { Copy, FileText, Printer, Save, Sparkles, Trash2 } from 'lucide-react';
import { toPersianDigits } from '../dateUtils';
import { DRAFT_SNIPPETS, DRAFT_TEMPLATES } from '../legalSuggestions';
import { EmptyState, Field, IconButton, StatusPill } from '../components/UI';

export default function DraftsPage({
  cases = [],
  drafts = [],
  profile = {},
  initialCaseId = '',
  onSaveDraft,
  onDeleteDraft,
  onCopyText
}) {
  const [caseId, setCaseId] = useState(initialCaseId || cases[0]?.id || '');
  const [templateId, setTemplateId] = useState(DRAFT_TEMPLATES[0].id);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [activeDraftId, setActiveDraftId] = useState(null);
  const [includeCoCounsel, setIncludeCoCounsel] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialCaseId && cases.some((x) => x.id === initialCaseId)) {
      setCaseId(initialCaseId);
    }
  }, [initialCaseId, cases]);

  const selectedCase = cases.find((x) => x.id === caseId) || cases[0] || null;
  const selectedTemplate = DRAFT_TEMPLATES.find((t) => t.id === templateId) || DRAFT_TEMPLATES[0];

  const generateTemplate = () => {
    if (!selectedCase) return;
    setActiveDraftId(null);
    setTitle(`${selectedTemplate.label} — ${selectedCase.clientName}`);
    let generated = selectedTemplate.body(selectedCase, profile);
    if (includeCoCounsel && selectedCase.coCounselName) {
      generated += `\nوکیل همکار: ${selectedCase.coCounselName}`;
    }
    setBody(generated);
  };

  const appendSnippet = (snippetText) => {
    setBody((prev) => `${prev}${prev.endsWith('\n') ? '' : '\n'}${snippetText}`);
  };

  const handleSaveCloud = async () => {
    if (!body.trim()) return;
    setSaving(true);
    const savedId = await onSaveDraft?.(activeDraftId, {
      caseId: selectedCase?.id || '',
      caseTitle: selectedCase?.title || '',
      templateId,
      title: title.trim() || `${selectedTemplate.label} — ${selectedCase?.clientName || 'بدون پرونده'}`,
      body
    });
    if (savedId) setActiveDraftId(savedId);
    setSaving(false);
  };

  const loadDraft = (d) => {
    setActiveDraftId(d.id);
    if (d.caseId) setCaseId(d.caseId);
    if (d.templateId) setTemplateId(d.templateId);
    setTitle(d.title || '');
    setBody(d.body || '');
  };

  const printDraft = () => {
    document.body.classList.add('print-draft');
    const cleanup = () => document.body.classList.remove('print-draft');
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
    window.setTimeout(cleanup, 1500);
  };

  const wordCount = body.trim() ? body.trim().split(/\s+/).length : 0;

  return (
    <div className="page-content">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">LEGAL DRAFTING STUDIO</p>
          <h2>استودیوی تنظیم و بایگانی لوایح</h2>
          <p>۱۰ قالب استاندارد با درج خودکار مشخصات پرونده و پروفایل وکیل، ذخیره ابری در فضای کاری و چاپ استاندارد A4.</p>
        </div>
      </section>

      <div className="draft-layout">
        <section className="panel draft-editor-panel">
          <div className="form-grid">
            <Field label="انتخاب پرونده">
              <select value={selectedCase?.id || ''} onChange={(e) => setCaseId(e.target.value)}>
                {cases.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title} — {x.clientName}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="قالب لایحه / سند قضایی">
              <select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                {DRAFT_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label} ({t.category})
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {selectedCase?.coCounselName && (
            <label className="check-field">
              <input
                type="checkbox"
                checked={includeCoCounsel}
                onChange={(e) => setIncludeCoCounsel(e.target.checked)}
              />
              <span>درج نام وکیل همکار (<b>{selectedCase.coCounselName}</b>) در امضای لایحه مشترک</span>
            </label>
          )}

          <div className="draft-toolbar">
            <button type="button" className="button button-primary" onClick={generateTemplate} disabled={!selectedCase}>
              <Sparkles size={15} /> تولید قالب با مشخصات پرونده
            </button>
            <button type="button" className="button button-outline" onClick={handleSaveCloud} disabled={!body.trim() || saving}>
              {saving ? <span className="spinner" /> : <Save size={15} />} {activeDraftId ? 'به‌روزرسانی پیش‌نویس' : 'ذخیره در ابر'}
            </button>
            <button
              type="button"
              className="button button-outline"
              onClick={() => onCopyText?.(body, 'متن لایحه در کلیپ‌بورد کپی شد.')}
              disabled={!body.trim()}
            >
              <Copy size={15} /> کپی متن
            </button>
            <button type="button" className="button button-outline" onClick={printDraft} disabled={!body.trim()}>
              <Printer size={15} /> چاپ / PDF
            </button>
          </div>

          <Field label="عنوان پیش‌نویس">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: لایحه دفاعیه جلسه اول — پرونده مطالبه وجه"
            />
          </Field>

          <div className="snippets-bar">
            <span>درج سریع بند قانونی:</span>
            {DRAFT_SNIPPETS.map((sn) => (
              <button key={sn.label} type="button" className="snippet-chip" onClick={() => appendSnippet(sn.text)}>
                + {sn.label}
              </button>
            ))}
          </div>

          <Field label={`متن لایحه (${toPersianDigits(wordCount)} واژه)`} full>
            <textarea
              className="draft-textarea"
              rows="20"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="قالب مورد نظر را انتخاب و دکمه «تولید قالب» را بزن، یا متن لایحه را مستقیماً اینجا بنویس…"
            />
          </Field>

          <p className="form-warning">
            این ابزار صرفاً ساختار و اطلاعات شناسنامه پرونده را درج می‌کند؛ استدلال حقوقی، تطبیق مواد قانونی و کنترل مهلت‌ها بر عهده وکیل است.
          </p>

          {/* Clean A4 Print Area for Draft */}
          <div className="draft-print-area" dir="rtl">
            <pre>{body}</pre>
          </div>
        </section>

        <aside className="panel draft-saved-panel">
          <div className="panel-heading">
            <div>
              <h3>پیش‌نویس‌های ذخیره‌شده</h3>
              <p>{toPersianDigits(drafts.length)} سند در فضای ابری</p>
            </div>
          </div>
          {drafts.length ? (
            <div className="saved-draft-list">
              {drafts.map((d) => (
                <article
                  key={d.id}
                  className={`saved-draft-item ${activeDraftId === d.id ? 'is-active' : ''}`}
                >
                  <button type="button" className="saved-draft-main" onClick={() => loadDraft(d)}>
                    <strong>{d.title || 'پیش‌نویس بدون عنوان'}</strong>
                    <small>{d.caseTitle || 'عمومی'}</small>
                    <time>{d.updatedAt ? toPersianDigits(new Date(d.updatedAt).toLocaleDateString('fa-IR')) : ''}</time>
                  </button>
                  <IconButton
                    title="حذف پیش‌نویس"
                    danger
                    onClick={() => {
                      if (activeDraftId === d.id) setActiveDraftId(null);
                      onDeleteDraft?.(d);
                    }}
                  >
                    <Trash2 size={14} />
                  </IconButton>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={FileText}
              title="پیش‌نویسی ذخیره نشده"
              detail="پس از نگارش لایحه، با دکمه «ذخیره در ابر» آن را برای ویرایش‌های بعدی نگهداری کن."
            />
          )}
        </aside>
      </div>
    </div>
  );
}
