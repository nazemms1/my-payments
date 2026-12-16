// js/charts.js
// رسوم SVG بسيطة بلا مكتبات خارجية. كل دالة تعيد نصاً (SVG) ولا تلمس DOM،
// لذلك يمكن اختبارها بسهولة. الألوان تأتي من صفوف CSS وليس من هذا الملف.

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

const round = (n) => Math.round(n * 10) / 10;

// أعلى قيمة "مرتبة" للمحور، مثل 4,700 ← 5,000 و 5,100 ← 10,000
export function niceMax(value) {
  if (!(value > 0)) return 1;
  const base = 10 ** Math.floor(Math.log10(value));
  const f = value / base;
  const step = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return step * base;
}

// تسمية مختصرة للمحور: 2500 ← 2.5k
export function compactNumber(n) {
  if (Math.abs(n) < 1000) return String(Math.round(n));
  const k = n / 1000;
  return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
}

/**
 * مخطط أعمدة مزدوجة (دخل ومصروف) مع خط للادخار.
 * points: [{ label, income, expense, saved, current }]
 * fmt: دالة تنسيق للتلميحات (title) عند المرور بالمؤشر
 */
export function trendChartSvg(points, { fmt = String } = {}) {
  const W = 640;
  const H = 280;
  const padL = 46;
  const padR = 12;
  const padT = 14;
  const padB = 38;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const base = padT + innerH;

  const peak = Math.max(0, ...points.flatMap((p) => [p.income, p.expense, p.saved]));
  const max = niceMax(peak);
  const y = (v) => base - (Math.max(0, v) / max) * innerH;
  const n = Math.max(1, points.length);
  const gw = innerW / n;
  const barW = Math.min(26, gw * 0.28);
  // بلا بيانات تبقى تسمية الصفر فقط، وإلا تُكتب القيم الكسرية للمحور كأرقام مُقرَّبة خاطئة
  const tickLabel = (v) => (peak === 0 ? (v === 0 ? '0' : '') : compactNumber(v));

  const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const yy = round(y(max * f));
    return `<line class="ch-grid" x1="${padL}" x2="${W - padR}" y1="${yy}" y2="${yy}"></line>
      <text class="ch-axis" x="${padL - 8}" y="${round(yy + 5)}" text-anchor="end">${tickLabel(max * f)}</text>`;
  }).join('');

  const bars = points.map((p, i) => {
    const left = padL + gw * i;
    const cx = left + gw / 2;
    const band = p.current
      ? `<rect class="ch-band" x="${round(left + 4)}" y="${padT}" width="${round(gw - 8)}" height="${innerH}" rx="12"></rect>`
      : '';
    const bar = (cls, x, value, name) => {
      const top = y(value);
      return `<rect class="${cls}" x="${round(x)}" y="${round(top)}" width="${round(barW)}" height="${round(base - top)}" rx="5">
        <title>${name}: ${esc(fmt(value))}</title></rect>`;
    };
    return `${band}
      ${bar('ch-in', cx - barW - 3, p.income, 'دخل')}
      ${bar('ch-out', cx + 3, p.expense, 'مصروف')}
      <text class="ch-label${p.current ? ' is-current' : ''}" x="${round(cx)}" y="${H - 10}" text-anchor="middle">${esc(p.label)}</text>`;
  }).join('');

  const savedPts = points.map((p, i) => [padL + gw * i + gw / 2, y(p.saved)]);
  const line = savedPts.map(([x, yy], i) => `${i ? 'L' : 'M'}${round(x)} ${round(yy)}`).join(' ');
  const dots = savedPts.map(([x, yy], i) => `<circle class="ch-dot" cx="${round(x)}" cy="${round(yy)}" r="4.5">
      <title>ادخار: ${esc(fmt(points[i].saved))}</title></circle>`).join('');
  const savingsLine = points.length > 1 ? `<path class="ch-line" d="${line}"></path>` : '';

  return `<svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="الدخل والمصروف والادخار لآخر ${points.length} أشهر">
    ${grid}${bars}${savingsLine}${dots}
  </svg>`;
}

/**
 * مخطط خطي مصغّر (sparkline) لقيم متتالية، يبدأ من الصفر ليبقى الحجم صادقاً.
 */
export function sparklineSvg(values, { tone = '' } = {}) {
  if (!values || values.length === 0) return '';
  const W = 200;
  const H = 52;
  const pad = 4;
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const span = max - min || 1;
  const n = values.length;
  const pts = values.map((v, i) => {
    const x = n > 1 ? pad + (i * (W - 2 * pad)) / (n - 1) : W / 2;
    const yy = H - pad - ((v - min) / span) * (H - 2 * pad);
    return [x, yy];
  });
  const line = pts.map(([x, yy], i) => `${i ? 'L' : 'M'}${round(x)} ${round(yy)}`).join(' ');
  const last = pts[pts.length - 1][0];
  const first = pts[0][0];
  const area = `${line} L${round(last)} ${H} L${round(first)} ${H} Z`;
  return `<svg class="spark ${tone}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    <path class="spark-area" d="${area}"></path>
    <path class="spark-line" d="${line}" vector-effect="non-scaling-stroke"></path>
  </svg>`;
}

/**
 * مخطط دائري: parts = [{ label, value, color }]. الأجزاء تبدأ من الأعلى وتتابع باتجاه عقارب الساعة.
 */
export function donutSvg(parts, { size = 180, thickness = 22, label = 'توزيع' } = {}) {
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const cx = size / 2;
  const total = parts.reduce((s, p) => s + (p.value > 0 ? p.value : 0), 0);
  let acc = 0;
  const arcs = total > 0
    ? parts.filter((p) => p.value > 0).map((p) => {
      const len = (p.value / total) * c;
      const seg = `<circle class="donut-seg" cx="${cx}" cy="${cx}" r="${round(r)}" stroke="${p.color}" stroke-width="${thickness}"
        stroke-dasharray="${round(len)} ${round(c - len)}" stroke-dashoffset="${round(-acc)}" transform="rotate(-90 ${cx} ${cx})">
        <title>${esc(p.label)}</title></circle>`;
      acc += len;
      return seg;
    }).join('')
    : '';
  return `<svg class="donut" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(label)}">
    <circle class="donut-track" cx="${cx}" cy="${cx}" r="${round(r)}" stroke-width="${thickness}"></circle>
    ${arcs}
  </svg>`;
}

/**
 * مؤشر دائري لنسبة مئوية (مثل استهلاك الميزانية). النسبة تُقص عند 100.
 */
export function ringSvg(pct, { size = 160, thickness = 14, tone = '' } = {}) {
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const cx = size / 2;
  const frac = Math.max(0, Math.min(100, Number(pct) || 0)) / 100;
  return `<svg class="ring ${tone}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <circle class="ring-track" cx="${cx}" cy="${cx}" r="${round(r)}" stroke-width="${thickness}"></circle>
    <circle class="ring-fill" cx="${cx}" cy="${cx}" r="${round(r)}" stroke-width="${thickness}"
      stroke-dasharray="${round(frac * c)} ${round(c)}" transform="rotate(-90 ${cx} ${cx})"></circle>
  </svg>`;
}
