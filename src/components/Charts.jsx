import React from 'react';
import { toPersianDigits } from '../dateUtils';
import { moneyShort } from '../utils/helpers';

const PALETTE = ['#3b6ea5', '#c49a4c', '#2d7d5f', '#be4b46', '#7a59b0', '#2b8a89'];

export function DonutChart({ data = [], centerValue, centerLabel }) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let accumulated = 0;

  return (
    <div className="donut-wrap">
      <div className="donut-svg-box">
        <svg viewBox="0 0 140 140" className="donut-svg" aria-hidden="true">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="var(--track-bg)" strokeWidth="16" />
          {total > 0 &&
            data.map((item, index) => {
              const fraction = item.value / total;
              const dash = fraction * circumference;
              const offset = -accumulated * circumference;
              accumulated += fraction;
              return (
                <circle
                  key={item.label}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={item.color || PALETTE[index % PALETTE.length]}
                  strokeWidth="16"
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={offset}
                  transform="rotate(-90 70 70)"
                />
              );
            })}
        </svg>
        <div className="donut-center">
          <strong>{toPersianDigits(centerValue ?? total)}</strong>
          <span>{centerLabel || 'کل'}</span>
        </div>
      </div>
      <div className="donut-legend">
        {data.length ? (
          data.map((item, index) => {
            const pct = total ? Math.round((item.value / total) * 100) : 0;
            return (
              <div className="legend-row" key={item.label}>
                <span className="legend-dot" style={{ background: item.color || PALETTE[index % PALETTE.length] }} />
                <span className="legend-name">{item.label}</span>
                <strong>{toPersianDigits(item.value)}</strong>
                <small>{toPersianDigits(pct)}٪</small>
              </div>
            );
          })
        ) : (
          <p className="muted">هنوز داده‌ای ثبت نشده است.</p>
        )}
      </div>
    </div>
  );
}

export function FinanceOverviewBars({ totalContract, totalReceived, totalOutstanding, totalExpenses }) {
  const maxVal = Math.max(totalContract, totalReceived, totalOutstanding, totalExpenses, 1);
  const rows = [
    { label: 'جمع قراردادها', value: totalContract, color: '#243c5a' },
    { label: 'وصولی کل', value: totalReceived, color: '#2d7d5f' },
    { label: 'مانده مطالبات', value: totalOutstanding, color: '#c49a4c' },
    { label: 'هزینه‌های پرداختی', value: totalExpenses, color: '#3b6ea5' }
  ];

  return (
    <div className="bar-chart">
      {rows.map((row) => (
        <div className="bar-row" key={row.label}>
          <div className="bar-head">
            <span>{row.label}</span>
            <strong>{moneyShort(row.value)}</strong>
          </div>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{
                width: `${Math.max(row.value > 0 ? 4 : 0, Math.round((row.value / maxVal) * 100))}%`,
                background: row.color
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function StageFunnelChart({ items = [], onSelectStage }) {
  const total = items.reduce((s, x) => s + x.count, 0) || 1;
  const maxCount = Math.max(...items.map((x) => x.count), 1);

  return (
    <div className="funnel-chart">
      {items.map((item, idx) => {
        const widthPct = item.count > 0 ? Math.max(10, Math.round((item.count / maxCount) * 100)) : 0;
        const sharePct = Math.round((item.count / total) * 100);
        return (
          <button
            key={item.label}
            type="button"
            className="funnel-row"
            onClick={() => onSelectStage?.(item.label)}
          >
            <span className="funnel-label">{item.label}</span>
            <div className="funnel-track">
              <div
                className="funnel-bar"
                style={{
                  width: `${widthPct}%`,
                  background: item.color || PALETTE[idx % PALETTE.length]
                }}
              />
            </div>
            <span className="funnel-val">
              <b>{toPersianDigits(item.count)}</b>
              <small>{toPersianDigits(sharePct)}٪</small>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function PhasePipelineChart({ phases = [], activePhaseFilter, onSelectPhase }) {
  const maxCount = Math.max(...phases.map((p) => p.count), 1);
  return (
    <div className="phase-pipeline-grid">
      {phases.map((p) => {
        const pct = p.count > 0 ? Math.max(12, Math.round((p.count / maxCount) * 100)) : 4;
        const selected = activePhaseFilter === p.id;
        return (
          <button
            key={p.id}
            type="button"
            className={`phase-col-card ${selected ? 'is-selected' : ''}`}
            onClick={() => onSelectPhase?.(selected ? 'همه' : p.id)}
          >
            <div className="phase-col-bar-wrap">
              <div
                className="phase-col-bar"
                style={{ height: `${pct}%`, background: p.color }}
              />
            </div>
            <strong className="phase-col-count">{toPersianDigits(p.count)}</strong>
            <span className="phase-col-name">{p.short}</span>
          </button>
        );
      })}
    </div>
  );
}

export function MonthlyTrendChart({ months = [] }) {
  if (!months.length) return <p className="muted">داده ماهانه کافی برای نمایش روند وجود ندارد.</p>;
  const width = 560;
  const height = 185;
  const padX = 28;
  const padY = 22;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2 - 18;
  const maxVal = Math.max(...months.map((m) => Math.max(m.events, m.cases)), 1);

  const pt = (idx, val) => {
    const x = months.length === 1 ? width / 2 : padX + (idx / (months.length - 1)) * usableW;
    const y = padY + usableH - (val / maxVal) * usableH;
    return [x, y];
  };

  const eventPoints = months.map((m, i) => pt(i, m.events));
  const casePoints = months.map((m, i) => pt(i, m.cases));

  const toLine = (pts) => pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const eventLine = toLine(eventPoints);
  const eventArea = `${eventLine} L${eventPoints[eventPoints.length - 1][0].toFixed(1)},${(padY + usableH).toFixed(1)} L${eventPoints[0][0].toFixed(1)},${(padY + usableH).toFixed(1)} Z`;
  const caseLine = toLine(casePoints);

  return (
    <div className="trend-chart-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} className="trend-svg" role="img" aria-label="نمودار روند ماهانه">
        <defs>
          <linearGradient id="tokanAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b6ea5" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#3b6ea5" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((frac) => {
          const y = padY + usableH - frac * usableH;
          return (
            <line
              key={frac}
              x1={padX}
              y1={y}
              x2={width - padX}
              y2={y}
              stroke="var(--line)"
              strokeDasharray="3 4"
            />
          );
        })}
        <path d={eventArea} fill="url(#tokanAreaGrad)" />
        <path d={eventLine} fill="none" stroke="#3b6ea5" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d={caseLine} fill="none" stroke="#c49a4c" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />

        {months.map((m, i) => {
          const [ex, ey] = eventPoints[i];
          const [cx, cy] = casePoints[i];
          return (
            <g key={m.key}>
              <circle cx={ex} cy={ey} r="4" fill="#3b6ea5" stroke="var(--paper)" strokeWidth="1.5">
                <title>{`${m.label}: ${toPersianDigits(m.events)} رویداد`}</title>
              </circle>
              <circle cx={cx} cy={cy} r="3.5" fill="#c49a4c" stroke="var(--paper)" strokeWidth="1.5">
                <title>{`${m.label}: ${toPersianDigits(m.cases)} پرونده`}</title>
              </circle>
              <text
                x={ex}
                y={height - 4}
                textAnchor="middle"
                fontSize="10"
                fill="var(--muted)"
              >
                {m.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="trend-legend">
        <span><i style={{ background: '#3b6ea5' }} /> رویدادها و اقدامات ماهانه</span>
        <span><i style={{ background: '#c49a4c' }} /> پرونده‌های ثبت‌شده</span>
      </div>
    </div>
  );
}

export function CategoryFinanceChart({ rows = [] }) {
  if (!rows.length) return <p className="muted">قرارداد مالی ثبت‌شده‌ای وجود ندارد.</p>;
  const maxVal = Math.max(...rows.map((r) => Math.max(r.contract, r.received)), 1);

  return (
    <div className="grouped-bars">
      {rows.map((r) => {
        const contractPct = Math.max(r.contract > 0 ? 5 : 0, Math.round((r.contract / maxVal) * 100));
        const receivedPct = Math.max(r.received > 0 ? 5 : 0, Math.round((r.received / maxVal) * 100));
        const rate = r.contract > 0 ? Math.round((r.received / r.contract) * 100) : 0;
        return (
          <div className="grouped-row" key={r.category}>
            <div className="grouped-head">
              <strong>{r.category}</strong>
              <small>
                وصولی: <b className="text-green">{moneyShort(r.received)}</b> از {moneyShort(r.contract)} ({toPersianDigits(rate)}٪)
              </small>
            </div>
            <div className="grouped-tracks">
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${contractPct}%`, background: '#274060' }} title="جمع قرارداد" />
              </div>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${receivedPct}%`, background: '#2d7d5f' }} title="وصولی" />
              </div>
            </div>
          </div>
        );
      })}
      <div className="trend-legend">
        <span><i style={{ background: '#274060' }} /> کل قرارداد</span>
        <span><i style={{ background: '#2d7d5f' }} /> مبلغ وصول‌شده</span>
      </div>
    </div>
  );
}

export function CourtWorkloadChart({ items = [] }) {
  if (!items.length) return <p className="muted">مرجع رسیدگی برای پرونده‌ها ثبت نشده است.</p>;
  const maxCount = Math.max(...items.map((i) => i.count), 1);

  return (
    <div className="bar-chart">
      {items.slice(0, 6).map((item) => (
        <div className="bar-row" key={item.name}>
          <div className="bar-head">
            <span className="truncate-label">{item.name}</span>
            <strong>{toPersianDigits(item.count)} پرونده</strong>
          </div>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{
                width: `${Math.max(10, Math.round((item.count / maxCount) * 100))}%`,
                background: 'linear-gradient(90deg, #34689b, #c49a4c)'
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
