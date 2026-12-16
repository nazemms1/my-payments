// js/app.js — منطق التطبيق: الدخول، التسجيل الصوتي، العمليات، الديون، الإحصاءات، والعرض
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { firebaseConfig, APP_SETTINGS } from './config.js';
import { parseTransaction, categoryForType, CATEGORIES } from './parser.js';
import {
  formatMoney, monthKeyOf, shiftMonth, walletBalance, monthStats, savingsTotals,
  monthPlan, debtProgress, computeAlerts, allocation, adviceFor, monthlyTrend,
  compareValues, compareCategories, cashEntryAction,
} from './finance.js';
import { trendChartSvg, sparklineSvg, donutSvg, ringSvg } from './charts.js';

// ---------- أدوات مساعدة ----------

const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));
const fmt = formatMoney;
const WARN_PCT = 75;
const DANGER_PCT = 90;

const dateToInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const inputToDate = (value) => {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
};
const dateShort = (d) => d.toLocaleDateString('en-GB');
const dayLabel = (d) => d.toLocaleDateString('ar-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });

const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MONTHS_SHORT = ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'];
const monthLabel = (key) => {
  const [y, m] = key.split('-');
  return `${MONTHS_AR[Number(m) - 1]} ${y}`;
};

const TYPE_LABELS = { income: 'دخل', expense: 'مصروف', savings: 'ادخار / تصريف' };
const PAGE_TITLES = { home: 'الرئيسية', transactions: 'العمليات', stats: 'الإحصاءات', debts: 'الديون' };

const svg = (body, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const ICON = {
  home: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>'),
  list: svg('<line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/>'),
  chart: svg('<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>'),
  debt: svg('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
  income: svg('<path d="M12 5v14"/><path d="M6 13l6 6 6-6"/>'),
  expense: svg('<path d="M12 19V5"/><path d="M6 11l6-6 6 6"/>'),
  savings: svg('<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>'),
  wallet: svg('<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v3"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>'),
  edit: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
  inbox: svg('<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1Z"/>'),
  gem: svg('<path d="M6 3h12l4 6-10 12L2 9Z"/><path d="M2 9h20"/>'),
  mic: svg('<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>'),
  plus: svg('<path d="M12 5v14"/><path d="M5 12h14"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'),
  close: svg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
  prev: svg('<path d="m9 18 6-6-6-6"/>'),
  next: svg('<path d="m15 18-6-6 6-6"/>'),
  shield: svg('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
  logout: svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>'),
};

const SPEECH_ERRORS = {
  'not-allowed': 'لم تُمنح صلاحية الميكروفون. اسمح به من إعدادات المتصفح.',
  'service-not-allowed': 'خدمة التعرف على الصوت غير مسموحة في هذا المتصفح.',
  'no-speech': 'لم أسمع شيئاً. حاول مرة أخرى.',
  'audio-capture': 'لم يتم العثور على ميكروفون.',
  network: 'التعرف على الصوت يحتاج اتصالاً بالإنترنت.',
  aborted: 'تم إيقاف التسجيل.',
};

const AUTH_ERRORS = {
  'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة',
  'auth/wrong-password': 'كلمة المرور غير صحيحة',
  'auth/user-not-found': 'لا يوجد حساب بهذا البريد',
  'auth/invalid-email': 'صيغة البريد الإلكتروني غير صحيحة',
  'auth/too-many-requests': 'محاولات كثيرة، انتظر قليلاً ثم حاول مجدداً',
  'auth/network-request-failed': 'تحقق من اتصال الإنترنت',
  'auth/user-disabled': 'هذا الحساب موقوف',
};

// ---------- الحالة ----------

let auth;
let db;
let currentUser = null;
let transactions = [];
let debts = [];
let limits = {};
let unsubscribers = [];

const state = {
  page: 'home',
  month: monthKeyOf(new Date()),
  cur: APP_SETTINGS.defaultCurrency,
  txFilter: 'all',
  txQuery: '',
  debtTab: 'lent',
};

let editingTxId = null;
let editingDebtId = null;
let settleDebtId = null;
let toastTimer = null;

// حالة التسجيل الصوتي المتواصل
let voiceRec = null;          // كائن التعرف الحالي (يُعاد إنشاؤه عند كل تشغيل)
let voiceOn = false;          // هل يريد المستخدم الاستماع الآن
let voiceDrafts = [];         // العمليات الملتقطة غير المحفوظة
let voiceSeq = 0;
let voiceRestartTimer = null;
let voiceStartedAt = 0;
let voiceQuickEnds = 0;       // عدد مرات انتهاء التعرف بسرعة دون التقاط شيء

const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;

// مراجع المجموعات (تتطلب مستخدماً مسجلاً)
const txCol = () => collection(db, 'users', currentUser.uid, 'transactions');
const debtCol = () => collection(db, 'users', currentUser.uid, 'debts');

// ---------- الدخول والاشتراك في البيانات ----------

function onAuthChanged(user) {
  currentUser = user;
  if (user) {
    $('loginView').classList.add('hidden');
    $('appView').classList.remove('hidden');
    $('avatarBtn').textContent = (user.email || '؟').charAt(0).toUpperCase();
    subscribeToData();
  } else {
    stopListeningToData();
    closeSheets();
    $('appView').classList.add('hidden');
    $('loginView').classList.remove('hidden');
  }
  renderAll();
}

async function onLogin(e) {
  e.preventDefault();
  setBusy('loginBtn', true);
  $('loginError').textContent = '';
  try {
    await signInWithEmailAndPassword(auth, $('loginEmail').value.trim(), $('loginPassword').value);
    $('loginPassword').value = '';
  } catch (err) {
    $('loginError').textContent = AUTH_ERRORS[err.code] || 'تعذر تسجيل الدخول، حاول مرة أخرى';
  } finally {
    setBusy('loginBtn', false);
  }
}

function subscribeToData() {
  stopListeningToData();
  const uid = currentUser.uid;
  unsubscribers.push(onSnapshot(
    query(collection(db, 'users', uid, 'transactions'), orderBy('date', 'desc')),
    (snap) => {
      transactions = snap.docs.map(normalizeTx);
      requestRender();
    },
    (err) => showToast(friendlyError(err), true),
  ));
  unsubscribers.push(onSnapshot(
    collection(db, 'users', uid, 'debts'),
    (snap) => {
      debts = snap.docs.map(normalizeDebt);
      requestRender();
    },
    (err) => showToast(friendlyError(err), true),
  ));
  unsubscribers.push(onSnapshot(
    doc(db, 'users', uid, 'settings', 'limits'),
    (snap) => {
      limits = snap.exists() ? (snap.data().limits || {}) : {};
      requestRender();
    },
    (err) => showToast(friendlyError(err), true),
  ));
}

function stopListeningToData() {
  unsubscribers.forEach((off) => off());
  unsubscribers = [];
  transactions = [];
  debts = [];
  limits = {};
}

function normalizeTx(snap) {
  const data = snap.data();
  return {
    ...data,
    id: snap.id,
    amount: Number(data.amount) || 0,
    date: data.date?.toDate ? data.date.toDate() : new Date(),
  };
}

function normalizeDebt(snap) {
  const data = snap.data();
  return {
    ...data,
    id: snap.id,
    amount: Number(data.amount) || 0,
    dueDate: data.dueDate?.toDate ? data.dueDate.toDate() : null,
  };
}

function friendlyError(err) {
  if (err?.code === 'permission-denied') return 'لا توجد صلاحية. راجع قواعد Firestore في README.md';
  return 'حدث خطأ: ' + (err?.message || err);
}

// ---------- الحسابات المشتركة للعرض ----------

function knownCurrencies() {
  const set = new Set([APP_SETTINGS.defaultCurrency, ...APP_SETTINGS.currencies]);
  for (const t of transactions) if (t.currency) set.add(t.currency);
  for (const d of debts) if (d.currency) set.add(d.currency);
  return [...set];
}

function syncCurrency() {
  const known = knownCurrencies();
  if (!known.includes(state.cur)) state.cur = known[0];
}

function limitFor(cur) {
  const l = limits[cur] || {};
  return { budget: Number(l.budget) || 0, reserve: Number(l.reserve) || 0 };
}

function monthTxs() {
  return transactions.filter((t) => monthKeyOf(t.date) === state.month);
}

// كل ما تحتاجه الصفحات لعملة الاختيار والشهر الحالي
function currentView() {
  const cur = state.cur;
  const today = new Date();
  const lim = limitFor(cur);
  const stats = monthStats(transactions, state.month, cur);
  const plan = monthPlan({ key: state.month, today, spent: stats.expense, budget: lim.budget });
  const wallet = walletBalance(transactions, cur);
  const curDebts = debts
    .filter((d) => d.currency === cur)
    .map((d) => debtProgress(d, transactions, today));
  const alerts = computeAlerts({
    stats,
    plan,
    wallet,
    reserve: lim.reserve,
    budget: lim.budget,
    debts: curDebts,
    warnPct: WARN_PCT,
    dangerPct: DANGER_PCT,
  });
  return { cur, today, lim, stats, plan, wallet, alerts, curDebts };
}

// ---------- العرض ----------

// نرسم الصفحة الظاهرة فقط: إعادة بناء الصفحات الأربع عند كل نقرة كانت سبب البطء
const PAGE_RENDERERS = {
  home: () => renderHome(),
  transactions: () => renderTransactions(),
  stats: () => renderStats(),
  debts: () => renderDebts(),
};

function renderAll() {
  if (!currentUser) return;
  syncCurrency();
  $('monthLabel').textContent = monthLabel(state.month);
  renderCurSwitches();
  PAGE_RENDERERS[state.page]?.();
  renderInstallBar();
}

// تحديثات Firestore التي تصل دفعة واحدة (مثلاً عند فتح التطبيق) تُدمج في رسمة واحدة
let renderQueued = false;
function requestRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    renderAll();
  });
}

function renderCurSwitches() {
  const html = knownCurrencies()
    .map((c) => `<button type="button" class="cur-pill${c === state.cur ? ' is-active' : ''}" data-cur="${esc(c)}">${esc(c)}</button>`)
    .join('');
  document.querySelectorAll('[data-cur-switch]').forEach((el) => { el.innerHTML = html; });
}

function emptyHtml(icon, text) {
  return `<div class="empty"><div class="empty-ico">${icon}</div><p>${esc(text)}</p></div>`;
}

function alertHtml(a) {
  return `<div class="alert alert-${a.level}"><h3>${esc(a.title)}</h3><p>${esc(a.text)}</p></div>`;
}

function statusOf(alerts) {
  const top = alerts[0];
  if (top.level === 'danger') return { cls: 'is-danger', text: 'مرحلة خطرة' };
  if (top.level === 'warn') return { cls: 'is-warn', text: 'تنبيه مبكر' };
  return { cls: '', text: 'وضع مستقر' };
}

function toneOf(pct) {
  if (pct >= DANGER_PCT) return 'is-danger';
  if (pct >= WARN_PCT) return 'is-warn';
  return '';
}

// نسبة الاستهلاك تحمل علامات التنبيه (75% و90%)، أما سداد الدين فلا تحملها
function progressHtml(pct, cls = '', showMarks = true) {
  const w = Math.min(100, Math.max(0, pct || 0));
  const marks = showMarks
    ? `<span class="progress-mark" style="inset-inline-start:${WARN_PCT}%"></span>
    <span class="progress-mark" style="inset-inline-start:${DANGER_PCT}%"></span>`
    : '';
  return `<div class="progress" aria-hidden="true">
    <div class="progress-fill ${cls}" style="width:${w.toFixed(1)}%"></div>
    ${marks}
  </div>`;
}

// ---------- الرئيسية: لوحة المتابعة ----------

const CHART_COLORS = ['#34d399', '#fbbf24', '#38bdf8', '#fb923c', '#fb7185', '#6ee7b7', '#fde68a', '#7dd3fc'];
const OTHER_COLOR = '#64748b';

const pctOf = (value, max) => (max > 0 ? ((value / max) * 100).toFixed(1) : '0');

const trendPoints = (trend) => trend.map((t) => ({
  label: MONTHS_SHORT[Number(t.key.slice(5)) - 1],
  income: t.income,
  expense: t.expense,
  saved: t.saved,
  current: t.key === state.month,
}));

// شارة التغيّر مقارنة بالشهر السابق. higherIsGood: هل الزيادة في هذا المقياس مفيدة؟
function deltaChip(cmp, higherIsGood = true) {
  if (cmp.pct === null) {
    return cmp.current === 0
      ? '<span class="delta is-flat">—</span>'
      : '<span class="delta is-new">جديد</span>';
  }
  if (Math.abs(cmp.pct) < 0.5) return '<span class="delta is-flat">ثابت</span>';
  const up = cmp.diff > 0;
  const good = up === higherIsGood;
  return `<span class="delta ${good ? 'is-good' : 'is-bad'}">${up ? '▲' : '▼'} ${Math.round(Math.abs(cmp.pct))}%</span>`;
}

function kpiCard({ label, value, cur, tone, cmp, higherIsGood, spark, prevName }) {
  return `<article class="glass dash-kpi">
    <div class="dash-kpi-top">
      <span class="dash-kpi-label"><i class="kpi-dot ${tone}"></i>${label}</span>
      ${deltaChip(cmp, higherIsGood)}
    </div>
    <div class="dash-kpi-value num">${fmt(value)}<small>${esc(cur)}</small></div>
    <div class="dash-kpi-foot">
      <span class="kpi-note">مقارنة بـ ${esc(prevName)}</span>
      <div class="dash-spark">${sparklineSvg(spark, { tone })}</div>
    </div>
  </article>`;
}

// ما عليك وما لك من ديون غير المسددة، حتى لا يُقرأ الرصيد كله على أنه مالك
function heroDebtsHtml(curDebts) {
  const open = curDebts.filter((d) => !d.settled);
  const sum = (arr) => arr.reduce((s, d) => s + d.remaining, 0);
  const owedToMe = sum(open.filter((d) => d.direction === 'lent'));
  const iOwe = sum(open.filter((d) => d.direction === 'borrowed'));
  if (!owedToMe && !iOwe) return '';
  return `<div class="hero-debts">${iOwe ? `<span class="hero-chip is-out">عليك ${fmt(iOwe)}</span>` : ''}${owedToMe ? `<span class="hero-chip is-in">لك ${fmt(owedToMe)}</span>` : ''}</div>`;
}

function renderHome() {
  const v = currentView();
  const { cur, stats } = v;
  const st = statusOf(v.alerts);
  const prevKey = shiftMonth(state.month, -1);
  const prevName = monthLabel(prevKey);
  const prev = monthStats(transactions, prevKey, cur);
  const trend = monthlyTrend(transactions, state.month, cur, 6);

  $('dashKpis').innerHTML = [
    kpiCard({ label: 'دخل الشهر', value: stats.income, cur, tone: 'd-in', higherIsGood: true, prevName,
      cmp: compareValues(stats.income, prev.income), spark: trend.map((t) => t.income) }),
    kpiCard({ label: 'مصروف الشهر', value: stats.expense, cur, tone: 'd-out', higherIsGood: false, prevName,
      cmp: compareValues(stats.expense, prev.expense), spark: trend.map((t) => t.expense) }),
    kpiCard({ label: 'ادخار الشهر', value: stats.saved, cur, tone: 'd-sv', higherIsGood: true, prevName,
      cmp: compareValues(stats.saved, prev.saved), spark: trend.map((t) => t.saved) }),
    kpiCard({ label: 'المتبقي من الدخل', value: stats.remaining, cur, tone: 'd-left', higherIsGood: true, prevName,
      cmp: compareValues(stats.remaining, prev.remaining), spark: trend.map((t) => t.income - t.expense - t.saved) }),
  ].join('');

  const rate = stats.income > 0 ? Math.round((stats.saved / stats.income) * 100) : null;
  $('dashHero').innerHTML = `
    <div class="hero-top">
      <span class="hero-label">الرصيد المتاح · ${esc(cur)}</span>
      <span class="status-pill ${st.cls}">${st.text}</span>
    </div>
    <div class="hero-amount${v.wallet < 0 ? ' is-negative' : ''}">${fmt(v.wallet)}<small>${esc(cur)}</small></div>
    <p class="hero-note">${rate === null
      ? 'أضف دخل الشهر لتظهر نسبة الادخار.'
      : `ادخرت ${rate}% من دخل ${esc(monthLabel(state.month))}.`}</p>
    ${heroDebtsHtml(v.curDebts)}
    <div class="hero-actions">
      <button class="hero-action" type="button" data-quick="voice"><span class="quick-ico qi-expense">${ICON.mic}</span>صوت</button>
      <button class="hero-action" type="button" data-quick="income"><span class="quick-ico qi-income">${ICON.income}</span>دخل</button>
      <button class="hero-action" type="button" data-quick="savings"><span class="quick-ico qi-savings">${ICON.savings}</span>ادخار</button>
      <button class="hero-action" type="button" data-quick="debt"><span class="quick-ico qi-debt">${ICON.debt}</span>دين</button>
    </div>`;

  $('dashTrend').innerHTML = `
    <div class="card-head"><h2>الدخل والمصروف والادخار</h2><span class="hint">آخر 6 أشهر · ${esc(cur)}</span></div>
    ${trendChartSvg(trendPoints(trend), { fmt })}
    <div class="trend-legend">
      <span><i class="legend-dot s-in"></i>دخل</span>
      <span><i class="legend-dot s-out"></i>مصروف</span>
      <span><i class="legend-dot s-sv"></i>ادخار</span>
    </div>`;

  $('dashBudget').innerHTML = budgetCardHtml(v);

  $('dashCompare').innerHTML = `
    <div class="card-head"><h2>المصاريف مقارنة بـ ${esc(prevName)}</h2>
      <span class="legend-inline"><i class="legend-dot s-now"></i>هذا الشهر<i class="legend-dot s-prev"></i>السابق</span></div>
    ${compareHtml(v, prevKey, prevName)}`;

  $('dashCats').innerHTML = `
    <div class="card-head"><h2>توزيع المصاريف</h2><span class="hint">${esc(monthLabel(state.month))}</span></div>
    ${categoriesHtml(v)}`;

  const recent = monthTxs().slice(0, 5);
  $('dashRecent').innerHTML = `
    <div class="card-head"><h2>آخر العمليات</h2>
      <button class="link-btn" type="button" data-goto="transactions">عرض الكل</button></div>
    <div class="tx-list">${recent.length
      ? recent.map(txRow).join('')
      : emptyHtml(ICON.inbox, 'لا توجد عمليات في هذا الشهر. أضف أول عملية بالزر +.')}</div>`;

  $('dashAlerts').innerHTML = `
    <div class="card-head"><h2>التنبيهات</h2><span class="hint">قبل الوصول للخطر</span></div>
    <div class="alert-list">${v.alerts.slice(0, 4).map(alertHtml).join('')}</div>`;

  const tips = adviceFor(stats);
  $('dashAdvice').innerHTML = `
    <div class="card-head"><h2>توصيات لإدارة أموالك</h2></div>
    ${tips.length
      ? `<ul class="advice">${tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`
      : '<p class="hint">أضف دخلاً وعمليات لهذا الشهر لتظهر التوصيات.</p>'}`;
}

// مقارنة مصاريف التصنيفات بين الشهر الحالي والسابق
function compareHtml(v, prevKey, prevName) {
  const rows = compareCategories(transactions, state.month, prevKey, v.cur, 6);
  if (!rows.length) return emptyHtml(ICON.chart, 'لا توجد مصروفات هذا الشهر أو الشهر السابق للمقارنة.');
  const max = Math.max(1, ...rows.flatMap((r) => [r.current, r.previous]));
  return `<div class="cmp-list">${rows.map((r) => `
    <div class="cmp-row">
      <div class="cmp-top"><span class="cmp-name">${esc(r.name)}</span>${deltaChip(r, false)}</div>
      <div class="cmp-bars">
        <span class="cmp-prev" style="width:${pctOf(r.previous, max)}%"></span>
        <span class="cmp-now" style="width:${pctOf(r.current, max)}%"></span>
      </div>
      <div class="cmp-vals"><b class="num">${fmt(r.current)} ${esc(v.cur)}</b><small class="num">${esc(prevName)}: ${fmt(r.previous)}</small></div>
    </div>`).join('')}</div>`;
}

// توزيع المصاريف دائرياً: أكبر خمسة تصنيفات والباقي في "أخرى"
function categoriesHtml(v) {
  const { stats, cur } = v;
  if (!stats.categories.length) return emptyHtml(ICON.chart, 'لا توجد مصروفات في هذا الشهر بعد.');
  const top = stats.categories.slice(0, 5);
  const rest = stats.categories.slice(5).reduce((s, c) => s + c.amount, 0);
  const parts = top.map((c, i) => ({ label: c.name, value: c.amount, color: CHART_COLORS[i] }));
  if (rest > 0) parts.push({ label: 'أخرى', value: rest, color: OTHER_COLOR });
  return `
    <div class="donut-wrap">
      ${donutSvg(parts, { size: 190, thickness: 24, label: 'توزيع المصاريف حسب التصنيف' })}
      <div class="donut-center"><b class="num">${fmt(stats.expense)}</b><small>${esc(cur)}</small></div>
    </div>
    <ul class="donut-legend">${parts.map((p) => `
      <li><i style="background:${p.color}"></i><span>${esc(p.label)}</span><b class="num">${Math.round((p.value / stats.expense) * 100)}%</b></li>`).join('')}</ul>`;
}

function budgetCardHtml(v) {
  const { lim, stats, plan, cur } = v;
  const head = `<div class="card-head"><h2>ميزانية الشهر</h2>${lim.budget ? `<span class="hint num">${fmt(lim.budget)} ${esc(cur)}</span>` : ''}</div>`;
  if (!lim.budget) {
    return `${head}
      <p class="hint">حدّد ميزانية الشهر لتعرف كم يمكنك صرفه يومياً، وتصلك تنبيهات قبل المرحلة الخطرة.</p>
      <button class="btn btn-ghost btn-block" type="button" data-action="settings">تحديد الميزانية</button>`;
  }
  return `${head}
    <div class="ring-wrap">
      ${ringSvg(plan.usedPct, { tone: toneOf(plan.usedPct) })}
      <div class="ring-center"><b class="num">${Math.floor(plan.usedPct)}%</b><small>من الميزانية</small></div>
    </div>
    <div class="plan-grid">
      <div class="plan-item"><span>صرفت</span><b>${fmt(stats.expense)}</b></div>
      <div class="plan-item"><span>المتبقي</span><b>${fmt(plan.remainingBudget)}</b></div>
      <div class="plan-item"><span>المسموح يومياً</span><b>${plan.dailyAllowance === null ? '—' : fmt(plan.dailyAllowance)}</b></div>
      <div class="plan-item"><span>المتوقع بنهاية الشهر</span><b>${plan.projected === null ? '—' : fmt(plan.projected)}</b></div>
    </div>
    <p class="hint">التنبيه المبكر عند ${WARN_PCT}% والمرحلة الخطرة عند ${DANGER_PCT}%</p>`;
}

function txRow(t) {
  const kind = t.isDebt ? 'debt' : t.type;
  const label = t.isDebt ? (t.debtRole === 'pay' ? 'سداد دين' : 'دين') : (TYPE_LABELS[t.type] || t.type);
  const sign = t.type === 'income' ? '+' : t.type === 'expense' ? '−' : '';
  const icon = t.isDebt ? ICON.debt : (ICON[t.type] || '');
  const title = t.note || t.category || label;
  const extra = t.toAmount ? ` · استلمت ${fmt(t.toAmount)} ${esc(t.toCurrency || '')}` : '';
  return `<button class="tx-row t-${kind}" type="button" data-tx="${esc(t.id)}">
    <span class="tx-ico">${icon}</span>
    <span class="tx-body">
      <span class="tx-title">${esc(title)}</span>
      <span class="tx-meta">${esc(label)}${t.category ? ' · ' + esc(t.category) : ''}${extra}</span>
    </span>
    <span class="tx-amount">${sign}${fmt(t.amount)}<small>${esc(t.currency)}</small></span>
  </button>`;
}

function matchesFilter(t) {
  switch (state.txFilter) {
    case 'all': return true;
    case 'debt': return Boolean(t.isDebt);
    default: return t.type === state.txFilter && !t.isDebt;
  }
}

function searchText(t) {
  return [t.note, t.category, t.currency, t.toCurrency, String(t.amount), TYPE_LABELS[t.type]]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function renderTransactions() {
  document.querySelectorAll('#txChips [data-filter]').forEach((chip) => {
    chip.classList.toggle('is-active', chip.dataset.filter === state.txFilter);
  });

  const q = state.txQuery.trim().toLowerCase();
  const items = monthTxs().filter((t) => matchesFilter(t) && (!q || searchText(t).includes(q)));
  if (!items.length) {
    $('txList').innerHTML = emptyHtml(ICON.inbox, 'لا توجد عمليات تطابق الفلتر أو البحث في هذا الشهر.');
    return;
  }

  const groups = new Map();
  for (const t of items) {
    const key = dateToInput(t.date);
    if (!groups.has(key)) groups.set(key, { date: t.date, list: [] });
    groups.get(key).list.push(t);
  }

  $('txList').innerHTML = [...groups.values()].map((g) => `
    <div class="day-head">${esc(dayLabel(g.date))}</div>
    ${g.list.map(txRow).join('')}`).join('');
}

function kpi(dot, label, value, cur) {
  return `<div class="glass kpi">
    <span class="kpi-label"><i class="kpi-dot ${dot}"></i>${label}</span>
    <span class="kpi-value">${fmt(value)}<small>${esc(cur)}</small></span>
  </div>`;
}

function renderStats() {
  const v = currentView();
  const { stats, plan, lim, cur } = v;

  $('kpis').innerHTML = [
    kpi('d-in', 'دخل الشهر', stats.income, cur),
    kpi('d-out', 'مصروف الشهر', stats.expense, cur),
    kpi('d-sv', 'ادخار الشهر', stats.saved, cur),
    kpi('d-left', 'المتبقي من الدخل', stats.remaining, cur),
  ].join('');

  const status = plan.current
    ? `باقي ${plan.daysLeft} يوم في الشهر`
    : plan.past ? 'انتهى هذا الشهر' : 'لم يبدأ بعد';

  $('planCard').innerHTML = `
    <div class="card-head"><h2>خطة الشهر</h2><span class="hint">${esc(status)}</span></div>
    ${lim.budget
      ? `${progressHtml(plan.usedPct, toneOf(plan.usedPct))}
         <p class="hint">استهلكت <b class="num">${Math.floor(plan.usedPct)}%</b> من الميزانية (${fmt(stats.expense)} من ${fmt(lim.budget)} ${esc(cur)})</p>`
      : `<p class="hint">حدّد الميزانية من الإعدادات لتعرف الصرف اليومي المسموح.</p>`}
    <div class="plan-grid">
      <div class="plan-item"><span>الأيام المتبقية</span><b>${plan.current ? plan.daysLeft : '—'}</b></div>
      <div class="plan-item"><span>المسموح يومياً</span><b>${plan.dailyAllowance === null ? '—' : fmt(plan.dailyAllowance)}</b></div>
      <div class="plan-item"><span>المتوقع بنهاية الشهر</span><b>${plan.projected === null ? '—' : fmt(plan.projected)}</b></div>
      <div class="plan-item"><span>المتبقي من الميزانية</span><b>${plan.remainingBudget === null ? '—' : fmt(plan.remainingBudget)}</b></div>
    </div>`;

  const a = allocation(stats);
  $('allocCard').innerHTML = a
    ? `<div class="card-head"><h2>توزيع الدخل</h2><span class="hint">${monthLabel(state.month)}</span></div>
       <div class="stack">
         <span class="s-out" style="width:${a.spentPct.toFixed(1)}%"></span>
         <span class="s-sv" style="width:${a.savedPct.toFixed(1)}%"></span>
         <span class="s-left" style="width:${a.restPct.toFixed(1)}%"></span>
       </div>
       <div class="stack-legend">
         <div><span><i class="legend-dot s-out"></i>مصروف</span><b>${Math.round(a.spentPct)}%</b></div>
         <div><span><i class="legend-dot s-sv"></i>ادخار</span><b>${Math.round(a.savedPct)}%</b></div>
         <div><span><i class="legend-dot s-left"></i>متبقٍ</span><b>${Math.round(a.restPct)}%</b></div>
       </div>`
    : `<div class="card-head"><h2>توزيع الدخل</h2></div>
       <p class="hint">أضف دخل الشهر لتظهر نسب الصرف والادخار والمتبقي.</p>`;

  $('alertsCard').innerHTML = `
    <div class="card-head"><h2>التنبيهات</h2><span class="hint">قبل الوصول للخطر</span></div>
    <div class="alert-list">${v.alerts.map(alertHtml).join('')}</div>`;

  $('catCard').innerHTML = `
    <div class="card-head"><h2>المصاريف حسب التصنيف</h2></div>
    ${stats.categories.length
      ? `<div class="cat-list">${stats.categories.map((c) => `
          <div class="cat-row">
            <div class="cat-top"><span>${esc(c.name)}</span><span class="cat-val"><b>${fmt(c.amount)} ${esc(cur)}</b><em>${Math.round(c.pct)}%</em></span></div>
            <div class="cat-bar"><span style="width:${c.pct.toFixed(1)}%"></span></div>
          </div>`).join('')}</div>`
      : emptyHtml(ICON.chart, 'لا توجد مصروفات في هذا الشهر.')}`;

  const trend = monthlyTrend(transactions, state.month, cur, 6);
  $('trendCard').innerHTML = `
    <div class="card-head"><h2>آخر 6 أشهر</h2><span class="hint">${esc(cur)}</span></div>
    ${trendChartSvg(trendPoints(trend), { fmt })}
    <div class="trend-legend">
      <span><i class="legend-dot s-in"></i>دخل</span>
      <span><i class="legend-dot s-out"></i>مصروف</span>
      <span><i class="legend-dot s-sv"></i>ادخار</span>
    </div>`;

  const sv = savingsTotals(transactions, cur);
  const holdings = Object.entries(sv.holdings);
  $('holdCard').innerHTML = `
    <div class="card-head"><h2>المدخرات والمقتنيات</h2></div>
    <div class="info-row"><span>مدخرات ${esc(cur)}</span><b>${fmt(sv.total)} ${esc(cur)}</b></div>
    ${holdings.length
      ? `<div class="holding-list">${holdings.map(([c, val]) => `
          <div class="holding-row"><span class="cur-badge">${esc(c)}</span><b>${fmt(val)}</b></div>`).join('')}</div>`
      : emptyHtml(ICON.gem, 'لا توجد مقتنيات بعد. عند تصريف عملة أو شراء ذهب أدخل المبلغ المستلم ليظهر هنا.')}`;

  const tips = adviceFor(stats);
  $('adviceCard').innerHTML = `
    <div class="card-head"><h2>توصيات لإدارة أموالك</h2></div>
    ${tips.length
      ? `<ul class="advice">${tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`
      : `<p class="hint">أضف دخلاً وعمليات لهذا الشهر لتظهر التوصيات.</p>`}`;
}

function dueChip(d) {
  if (d.settled) return { cls: 'due-done', text: 'تم السداد بالكامل' };
  if (d.daysLeft === null) return { cls: 'due-none', text: 'بدون موعد' };
  if (d.daysLeft < 0) return { cls: 'due-late', text: `متأخر ${-d.daysLeft} يوم` };
  if (d.daysLeft === 0) return { cls: 'due-soon', text: 'يستحق اليوم' };
  if (d.daysLeft <= 7) return { cls: 'due-soon', text: `يستحق خلال ${d.daysLeft} يوم` };
  return { cls: 'due-ok', text: `متبقٍ ${d.daysLeft} يوم` };
}

function sortDebts(a, b) {
  if (a.settled !== b.settled) return a.settled ? 1 : -1;
  const ad = a.dueDate ? a.dueDate.getTime() : Infinity;
  const bd = b.dueDate ? b.dueDate.getTime() : Infinity;
  if (ad === bd) return 0;
  return ad < bd ? -1 : 1;
}

function debtCardHtml(d) {
  const chip = dueChip(d);
  const initial = esc((d.person || '؟').trim().charAt(0) || '؟');
  const dirText = d.direction === 'lent' ? 'مستحق لك' : 'مستحق عليك';
  const dueText = d.dueDate ? ` · الاستحقاق ${dateShort(d.dueDate)}` : '';
  return `
    <article class="glass debt-card">
      <div class="debt-top">
        <span class="debt-avatar ${d.direction === 'lent' ? 'lent' : 'borrowed'}">${initial}</span>
        <div class="debt-who">
          <span class="debt-name">${esc(d.person)}</span>
          <span class="debt-meta">${dirText}${dueText}${d.note ? ' · ' + esc(d.note) : ''}</span>
        </div>
        <div class="debt-amount">
          <b>${fmt(d.remaining)} ${esc(d.currency)}</b>
          <small>من ${fmt(d.amount)}</small>
        </div>
      </div>
      ${progressHtml(d.pct, '', false)}
      ${paymentsHtml(d.id)}
      <div class="debt-foot">
        <span class="due-chip ${chip.cls}">${chip.text}</span>
        <div class="debt-actions">
          ${d.settled ? '' : `<button class="btn btn-primary" type="button" data-debt-act="settle" data-id="${esc(d.id)}">سداد</button>`}
          <button class="icon-btn" type="button" data-debt-act="edit" data-id="${esc(d.id)}" aria-label="تعديل الدين">${ICON.edit}</button>
        </div>
      </div>
    </article>`;
}

// قائمة دفعات السداد لكل دين (الأحدث أولاً)
function paymentsHtml(debtId) {
  const pays = transactions
    .filter((t) => t.debtId === debtId && t.debtRole === 'pay')
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  if (!pays.length) return '';
  const rows = pays
    .map((t) => `<li><span>${dateShort(new Date(t.date))}</span><b>${fmt(t.amount)} ${esc(t.currency)}</b></li>`)
    .join('');
  return `<details class="debt-pays"><summary>الدفعات (${pays.length})</summary><ul>${rows}</ul></details>`;
}

function renderDebts() {
  const v = currentView();
  const list = v.curDebts;
  const sum = (arr) => arr.reduce((s, d) => s + d.remaining, 0);
  const owedToMe = sum(list.filter((d) => d.direction === 'lent' && !d.settled));
  const iOwe = sum(list.filter((d) => d.direction === 'borrowed' && !d.settled));
  const net = owedToMe - iOwe;

  $('debtSummary').innerHTML = `
    <div class="hero-top"><span class="hero-label">ملخص الديون · ${esc(v.cur)}</span></div>
    <div class="debt-summary-grid">
      <div><span>مستحق لي</span><b>${fmt(owedToMe)}</b></div>
      <div><span>مستحق عليّ</span><b>${fmt(iOwe)}</b></div>
      <div><span>الصافي</span><b>${fmt(net)}</b></div>
    </div>`;

  document.querySelectorAll('[data-debt-tab]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.debtTab === state.debtTab);
    btn.setAttribute('aria-selected', String(btn.dataset.debtTab === state.debtTab));
  });

  const active = list.filter((d) => d.direction === state.debtTab).sort(sortDebts);
  $('debtList').innerHTML = active.length
    ? active.map(debtCardHtml).join('')
    : emptyHtml(ICON.debt, state.debtTab === 'lent' ? 'لا توجد ديون مستحقة لك.' : 'لا توجد ديون عليك. ممتاز!');
}

// ---------- التنقل والنوافذ ----------

function showPage(name) {
  state.page = name;
  $('appView').dataset.page = name;
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === `page-${name}`));
  document.querySelectorAll('.tab[data-tab]').forEach((t) => t.classList.toggle('is-active', t.dataset.tab === name));
  $('pageTitle').textContent = PAGE_TITLES[name];
  window.scrollTo({ top: 0, behavior: 'auto' });
  renderAll();
}

function changeMonth(delta) {
  state.month = shiftMonth(state.month, delta);
  renderAll();
}

function openSheet(id) {
  document.querySelectorAll('.sheet.open').forEach((s) => s.classList.remove('open'));
  const sheet = $(id);
  sheet.classList.add('open');
  sheet.querySelector('.sheet-body')?.scrollTo(0, 0);
  $('backdrop').classList.add('open');
  document.body.classList.add('sheet-open');
}

function closeSheets() {
  stopVoice();
  editingTxId = null;
  document.querySelectorAll('.sheet.open').forEach((s) => s.classList.remove('open'));
  $('backdrop').classList.remove('open');
  document.body.classList.remove('sheet-open');
}

function onDocumentClick(e) {
  const t = e.target;

  if (t.closest('[data-close]')) return closeSheets();

  const cur = t.closest('[data-cur]');
  if (cur) {
    state.cur = cur.dataset.cur;
    return renderAll();
  }

  const tab = t.closest('[data-tab]');
  if (tab) return showPage(tab.dataset.tab);

  const go = t.closest('[data-goto]');
  if (go) return showPage(go.dataset.goto);

  const quick = t.closest('[data-quick]');
  if (quick) return onQuick(quick.dataset.quick);

  const filter = t.closest('[data-filter]');
  if (filter) {
    state.txFilter = filter.dataset.filter;
    return renderTransactions();
  }

  const debtTab = t.closest('[data-debt-tab]');
  if (debtTab) {
    state.debtTab = debtTab.dataset.debtTab;
    return renderDebts();
  }

  const debtAct = t.closest('[data-debt-act]');
  if (debtAct) return onDebtAction(debtAct.dataset.debtAct, debtAct.dataset.id);

  const txBtn = t.closest('[data-tx]');
  if (txBtn) return onTxClick(txBtn.dataset.tx);

  const example = t.closest('[data-example]');
  if (example) {
    $('transcript').value = example.dataset.example;
    $('transcript').focus();
    return;
  }

  if (t.closest('[data-action="settings"]')) return openSettings();
}

function onQuick(kind) {
  if (kind === 'voice') return openVoiceSheet();
  if (kind === 'income') return openEntry({ type: 'income' });
  if (kind === 'savings') return openEntry({ type: 'savings' });
  if (kind === 'debt') return openDebtSheet(null);
}

function injectIcons() {
  document.querySelectorAll('[data-icon]').forEach((el) => {
    el.innerHTML = ICON[el.dataset.icon] || '';
  });
}

// ---------- نافذة العملية ----------

function currentType() {
  return document.querySelector('input[name="txType"]:checked')?.value || 'expense';
}

function setType(type) {
  const radio = document.querySelector(`input[name="txType"][value="${type}"]`);
  if (radio) radio.checked = true;
  onTypeChange();
}

function onTypeChange() {
  const type = currentType();
  $('savingsExtra').classList.toggle('hidden', type !== 'savings');

  const select = $('category');
  const previous = select.value;
  select.innerHTML = CATEGORIES[type].map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
  if (CATEGORIES[type].includes(previous)) select.value = previous;
}

function setCategory(name) {
  if (!name) return;
  const select = $('category');
  if (![...select.options].some((o) => o.value === name)) select.add(new Option(name, name));
  select.value = name;
}

function openEntry({ type = 'expense', tx = null } = {}) {
  editingTxId = tx ? tx.id : null;
  $('txForm').reset();
  $('entryTitle').textContent = tx ? 'تعديل عملية' : 'عملية جديدة';
  $('saveBtn').textContent = tx ? 'حفظ التعديل' : 'حفظ';
  $('deleteTxBtn').classList.toggle('hidden', !tx);
  $('entryFootRow').classList.toggle('single', !tx);
  $('transcript').value = '';
  setMicStatus('اضغط الميكروفون وتكلم');

  if (tx) {
    setType(tx.type);
    $('amount').value = tx.amount ?? '';
    $('currency').value = tx.currency || state.cur;
    $('toAmount').value = tx.toAmount ?? '';
    $('toCurrency').value = tx.toCurrency || '';
    setCategory(tx.category);
    $('note').value = tx.note || '';
    $('txDate').value = dateToInput(tx.date);
  } else {
    setType(type);
    $('amount').value = '';
    $('currency').value = state.cur;
    $('toAmount').value = '';
    $('toCurrency').value = '';
    $('note').value = '';
    $('txDate').value = dateToInput(new Date());
  }

  openSheet('entrySheet');
}

function readEntryForm() {
  const type = currentType();
  const isSavings = type === 'savings';
  const toCurrency = $('toCurrency').value.trim();
  const toAmountRaw = $('toAmount').value;
  return {
    type,
    amount: Number($('amount').value),
    currency: $('currency').value.trim(),
    toAmount: isSavings && toAmountRaw !== '' ? Number(toAmountRaw) : null,
    toCurrency: isSavings && toCurrency ? toCurrency : null,
    category: $('category').value,
    note: $('note').value.trim(),
    date: $('txDate').value ? inputToDate($('txDate').value) : null,
  };
}

function validate(data) {
  if (!TYPE_LABELS[data.type]) return 'اختر نوع العملية';
  if (!(data.amount > 0)) return 'أدخل مبلغاً أكبر من صفر';
  if (!data.currency) return 'أدخل العملة';
  if (data.toAmount !== null && !(data.toAmount >= 0)) return 'المبلغ المستلم غير صحيح';
  if (data.toAmount && !data.toCurrency) return 'أدخل عملة المبلغ المستلم';
  if (!data.date) return 'اختر التاريخ';
  return null;
}

function fillFormFromSpeech(parsed) {
  setType(parsed.type);
  $('amount').value = parsed.amount ?? '';
  $('currency').value = parsed.currency || APP_SETTINGS.defaultCurrency;
  $('toAmount').value = parsed.toAmount ?? '';
  $('toCurrency').value = parsed.toCurrency || '';
  setCategory(parsed.category);
  $('note').value = parsed.note || '';
}

function swapSavingsFields() {
  const amount = $('amount').value;
  const currency = $('currency').value;
  $('amount').value = $('toAmount').value;
  $('currency').value = $('toCurrency').value;
  $('toAmount').value = amount;
  $('toCurrency').value = currency;
}

async function onSaveTransaction(e) {
  e.preventDefault();
  const data = readEntryForm();
  const error = validate(data);
  if (error) {
    showToast(error, true);
    return;
  }
  await saveTransaction(data);
}

async function saveTransaction(data, { undo = false } = {}) {
  if (!currentUser) return false;

  const payload = {
    type: data.type,
    amount: data.amount,
    currency: data.currency,
    toAmount: data.toAmount,
    toCurrency: data.toCurrency,
    category: data.category,
    note: data.note,
    date: Timestamp.fromDate(data.date),
  };

  setBusy('saveBtn', true);
  try {
    if (editingTxId) {
      await updateDoc(doc(txCol(), editingTxId), payload);
      showToast('تم حفظ التعديل ✓');
    } else {
      const ref = await addDoc(txCol(), { ...payload, createdAt: serverTimestamp() });
      if (undo) {
        const summary = `${fmt(data.amount)} ${data.currency} · ${data.category}`;
        showToast(`تم حفظ ${summary}`, false, { label: 'تراجع', onClick: () => undoTransaction(ref.id) });
      } else {
        showToast('تم الحفظ ✓');
      }
    }
    state.month = monthKeyOf(data.date);
    closeSheets();
    return true;
  } catch (err) {
    showToast(friendlyError(err), true);
    return false;
  } finally {
    setBusy('saveBtn', false);
  }
}

async function undoTransaction(id) {
  try {
    await deleteDoc(doc(txCol(), id));
    showToast('تم التراجع عن الحفظ');
  } catch (err) {
    showToast(friendlyError(err), true);
  }
}

function onTxClick(id) {
  const tx = transactions.find((t) => t.id === id);
  if (!tx) return;
  if (tx.isDebt) {
    showPage('debts');
    showToast('عدّل الدين أو سدّده من هذه الصفحة');
    return;
  }
  openEntry({ tx });
}

async function deleteEditingTx() {
  if (!editingTxId || !confirm('حذف هذه العملية نهائياً؟')) return;
  try {
    await deleteDoc(doc(txCol(), editingTxId));
    closeSheets();
    showToast('تم الحذف');
  } catch (err) {
    showToast(friendlyError(err), true);
  }
}

// ---------- الديون ----------

const debtTxNote = (direction, person) => (
  direction === 'lent' ? `إقراض: ${person}` : `اقتراض من: ${person}`
);

function setDebtDirection(direction) {
  const radio = document.querySelector(`input[name="debtDir"][value="${direction}"]`);
  if (radio) radio.checked = true;
}

function openDebtSheet(debt) {
  editingDebtId = debt ? debt.id : null;
  $('debtForm').reset();
  $('debtTitle').textContent = debt ? 'تعديل الدين' : 'دين جديد';
  $('debtFootRow').classList.toggle('single', !debt);
  $('deleteDebtBtn').classList.toggle('hidden', !debt);
  setDebtDirection(debt ? debt.direction : 'lent');
  $('debtPerson').value = debt ? debt.person : '';
  $('debtAmount').value = debt ? debt.amount : '';
  $('debtCurrency').value = debt ? debt.currency : state.cur;
  $('debtDue').value = debt?.dueDate ? dateToInput(debt.dueDate) : '';
  $('debtNote').value = debt?.note || '';
  // الافتراضي: لا حركة نقدية. في التعديل يعكس الخيار الحركة المسجلة فعلاً
  $('debtMoveCash').checked = Boolean(debt && openCashEntry(debt.id));
  openSheet('debtSheet');
}

async function onSaveDebt(e) {
  e.preventDefault();
  if (!currentUser) return;

  const direction = document.querySelector('input[name="debtDir"]:checked')?.value || 'lent';
  const person = $('debtPerson').value.trim();
  const amount = Number($('debtAmount').value);
  const currency = $('debtCurrency').value.trim();
  const dueValue = $('debtDue').value;
  const note = $('debtNote').value.trim();
  const moveCash = $('debtMoveCash').checked;

  if (!person) return showToast('اكتب اسم الشخص', true);
  if (!(amount > 0)) return showToast('أدخل مبلغاً أكبر من صفر', true);
  if (!currency) return showToast('أدخل العملة', true);

  const payload = {
    direction,
    person,
    amount,
    currency,
    dueDate: dueValue ? Timestamp.fromDate(inputToDate(dueValue)) : null,
    note,
  };

  setBusy('debtSubmit', true);
  try {
    if (editingDebtId) await updateDebt(editingDebtId, payload, moveCash);
    else await createDebt(payload, moveCash);
    closeSheets();
    showToast('تم حفظ الدين ✓');
  } catch (err) {
    showToast(friendlyError(err), true);
  } finally {
    setBusy('debtSubmit', false);
  }
}

async function createDebt(payload, moveCash) {
  const debtRef = doc(debtCol());
  const batch = writeBatch(db);
  batch.set(debtRef, { ...payload, createdAt: serverTimestamp() });
  if (moveCash) {
    batch.set(doc(txCol()), {
      type: payload.direction === 'lent' ? 'expense' : 'income',
      amount: payload.amount,
      currency: payload.currency,
      toAmount: null,
      toCurrency: null,
      category: 'أخرى',
      note: debtTxNote(payload.direction, payload.person),
      date: Timestamp.now(),
      isDebt: true,
      debtId: debtRef.id,
      debtRole: 'open',
      createdAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

// الحركة النقدية للدين (استلام أو إعطاء المبلغ): إن وُجدت تُعرض في الخيار وتُعدَّل
function openCashEntry(debtId) {
  return transactions.find((t) => t.debtId === debtId && t.debtRole === 'open') || null;
}

// تعديل الدين: تُضاف الحركة النقدية أو تُعدَّل أو تُحذف حسب الخيار، فيتصحح رصيد المحفظة
async function updateDebt(id, payload, moveCash) {
  const batch = writeBatch(db);
  batch.update(doc(debtCol(), id), payload);
  const open = openCashEntry(id);
  const fields = {
    type: payload.direction === 'lent' ? 'expense' : 'income',
    amount: payload.amount,
    currency: payload.currency,
    note: debtTxNote(payload.direction, payload.person),
  };
  const action = cashEntryAction(Boolean(open), moveCash);
  if (action === 'update') {
    batch.update(doc(txCol(), open.id), fields);
  } else if (action === 'create') {
    batch.set(doc(txCol()), {
      ...fields,
      toAmount: null,
      toCurrency: null,
      category: 'أخرى',
      date: Timestamp.now(),
      isDebt: true,
      debtId: id,
      debtRole: 'open',
      createdAt: serverTimestamp(),
    });
  } else if (action === 'delete') {
    batch.delete(doc(txCol(), open.id));
  }
  await batch.commit();
}

async function deleteDebt(id) {
  const debt = debts.find((d) => d.id === id);
  if (!debt || !confirm(`حذف الدين مع ${debt.person} وكل حركات سداده من المحفظة؟`)) return;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(debtCol(), id));
    transactions
      .filter((t) => t.debtId === id)
      .forEach((t) => batch.delete(doc(txCol(), t.id)));
    await batch.commit();
    closeSheets();
    showToast('تم حذف الدين');
  } catch (err) {
    showToast(friendlyError(err), true);
  }
}

function settleTarget() {
  const debt = debts.find((d) => d.id === settleDebtId);
  return debt ? debtProgress(debt, transactions, new Date()) : null;
}

function openSettle(id) {
  settleDebtId = id;
  const d = settleTarget();
  if (!d || d.settled) {
    showToast('هذا الدين مسدد بالكامل');
    return;
  }
  $('settlePerson').textContent = d.person;
  $('settleInfo').textContent = `${d.direction === 'lent' ? 'يسدد لك' : 'تسدد له'} · المتبقي ${fmt(d.remaining)} ${d.currency}`;
  $('settleCur').textContent = d.currency;
  $('settleAmount').value = d.remaining;
  $('settleDate').value = dateToInput(new Date());
  openSheet('settleSheet');
}

async function onSaveSettlement(e) {
  e.preventDefault();
  const d = settleTarget();
  if (!d || d.settled || !currentUser) {
    closeSheets();
    return;
  }
  const amount = Number($('settleAmount').value);
  if (!(amount > 0)) return showToast('أدخل مبلغاً أكبر من صفر', true);
  if (amount > d.remaining + 0.005) return showToast('المبلغ أكبر من المتبقي', true);

  setBusy('settleSubmit', true);
  try {
    await addDoc(txCol(), {
      type: d.direction === 'lent' ? 'income' : 'expense',
      amount,
      currency: d.currency,
      toAmount: null,
      toCurrency: null,
      category: 'أخرى',
      note: d.direction === 'lent' ? `سداد من: ${d.person}` : `سداد إلى: ${d.person}`,
      date: Timestamp.fromDate(inputToDate($('settleDate').value || dateToInput(new Date()))),
      isDebt: true,
      debtId: d.id,
      debtRole: 'pay',
      createdAt: serverTimestamp(),
    });
    const fullyPaid = amount >= d.remaining - 0.005;
    closeSheets();
    showToast(fullyPaid ? 'تم سداد الدين بالكامل ✓' : 'تم تسجيل السداد ✓');
  } catch (err) {
    showToast(friendlyError(err), true);
  } finally {
    setBusy('settleSubmit', false);
  }
}

function onDebtAction(action, id) {
  const debt = debts.find((d) => d.id === id);
  if (!debt) return;
  if (action === 'settle') return openSettle(id);
  if (action === 'edit') return openDebtSheet(debt);
}

// ---------- الإعدادات ----------

function openSettings() {
  $('accountMail').textContent = currentUser?.email || '';
  $('limitRows').innerHTML = knownCurrencies().map((c) => {
    const l = limitFor(c);
    return `<div class="limit-row" data-limit-cur="${esc(c)}">
      <span class="cur-badge">${esc(c)}</span>
      <label><span>الميزانية الشهرية</span>
        <input type="number" inputmode="decimal" min="0" step="any" data-limit="budget" value="${l.budget || ''}" placeholder="0" />
      </label>
      <label><span>الحد الأدنى للرصيد</span>
        <input type="number" inputmode="decimal" min="0" step="any" data-limit="reserve" value="${l.reserve || ''}" placeholder="0" />
      </label>
    </div>`;
  }).join('');
  openSheet('settingsSheet');
}

async function onSaveSettings() {
  if (!currentUser) return;
  const merged = { ...limits };
  document.querySelectorAll('[data-limit-cur]').forEach((row) => {
    merged[row.dataset.limitCur] = {
      budget: Number(row.querySelector('[data-limit="budget"]').value) || 0,
      reserve: Number(row.querySelector('[data-limit="reserve"]').value) || 0,
    };
  });

  setBusy('saveLimitsBtn', true);
  try {
    await setDoc(doc(db, 'users', currentUser.uid, 'settings', 'limits'), { limits: merged });
    closeSheets();
    showToast('تم حفظ الإعدادات ✓');
  } catch (err) {
    showToast(friendlyError(err), true);
  } finally {
    setBusy('saveLimitsBtn', false);
  }
}

// ---------- التسجيل الصوتي ----------

// state: '' | 'is-live' | 'is-ok' | 'is-error'
function setMicStatus(text, state = '') {
  const el = $('micStatus');
  el.textContent = text;
  el.className = 'status' + (state ? ' ' + state : '');
}

// ---------- التسجيل الصوتي المتواصل ----------
// يبقى الميكروفون مفتوحاً حتى يوقفه المستخدم، وكل عبارة تصبح عملية مسودة
// يختار المستخدم نوعها (مصروف أو دخل أو ادخار) ويعدّلها، ثم يحفظ الكل معاً

const VOICE_TYPES = [
  ['expense', 'مصروف', 't-out'],
  ['income', 'دخل', 't-in'],
  ['savings', 'ادخار', 't-sv'],
];

// state: '' | 'is-live' | 'is-ok' | 'is-error'
function setVoiceStatus(text, state = '') {
  const el = $('voiceStatus');
  el.textContent = text;
  el.className = 'status' + (state ? ' ' + state : '');
}

function setVoiceListening(on) {
  $('voiceBtn').classList.toggle('listening', on);
}

function openVoiceSheet() {
  openSheet('voiceSheet');
  renderVoiceDrafts();
  if (!SpeechRecognitionCtor) {
    $('voiceBtn').disabled = true;
    setVoiceStatus('المتصفح لا يدعم التعرف على الصوت. استخدم Chrome أو Edge، أو أضف العملية يدوياً.', 'is-error');
    return;
  }
  startVoice();
}

function toggleVoice() {
  if (voiceOn) {
    stopVoice();
    setVoiceStatus('توقف التسجيل. اضغط الميكروفون للمتابعة');
    return;
  }
  startVoice();
}

function startVoice() {
  if (!SpeechRecognitionCtor) return;
  clearTimeout(voiceRestartTimer);
  voiceRestartTimer = null;
  voiceOn = true;

  const rec = new SpeechRecognitionCtor();
  rec.lang = APP_SETTINGS.speechLang;
  rec.continuous = true; // لا ينتهي التسجيل عند كل وقفة
  rec.interimResults = true;
  voiceRec = rec;
  voiceStartedAt = Date.now();
  let errored = false;

  rec.onstart = () => {
    if (rec !== voiceRec) return;
    setVoiceListening(true);
    setVoiceStatus('أنا أستمع… قل العملية ثم توقف قليلاً', 'is-live');
  };

  rec.onresult = (event) => {
    if (rec !== voiceRec) return;
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (result.isFinal) addVoiceDraft(result[0].transcript);
      else interim += result[0].transcript;
    }
    $('voiceNow').textContent = interim.trim();
  };

  rec.onerror = (event) => {
    if (rec !== voiceRec) return;
    // no-speech وaborted لا تعنيان فشلاً، فـ onend يعيد التشغيل
    if (event.error === 'no-speech' || event.error === 'aborted') return;
    errored = true;
    voiceOn = false;
    setVoiceStatus(SPEECH_ERRORS[event.error] || 'حدث خطأ في التسجيل الصوتي', 'is-error');
  };

  rec.onend = () => {
    if (rec !== voiceRec) return; // نسخة أوقفناها بالفعل
    voiceRec = null;
    setVoiceListening(false);
    $('voiceNow').textContent = '';
    // انتهاء سريع متكرر دون التقاط شيء: نتوقف بدل حلقة إعادة تشغيل لا نهائية
    voiceQuickEnds = Date.now() - voiceStartedAt < 1500 ? voiceQuickEnds + 1 : 0;
    if (!voiceOn) {
      if (!errored) setVoiceStatus('توقف التسجيل. اضغط الميكروفون للمتابعة');
      return;
    }
    if (voiceQuickEnds >= 3) {
      voiceOn = false;
      setVoiceStatus('توقف التعرف على الصوت مراراً. اضغط الميكروفون للمحاولة مرة أخرى.', 'is-error');
      return;
    }
    // المتصفح أنهى الجلسة بعد وقفة أو مهلة، فنعيد تشغيلها
    voiceRestartTimer = setTimeout(() => {
      voiceRestartTimer = null;
      if (voiceOn) startVoice();
    }, 250);
  };

  try {
    rec.start();
  } catch (err) {
    voiceOn = false;
    voiceRec = null;
    setVoiceStatus('تعذر بدء التسجيل، اضغط الميكروفون مرة أخرى.', 'is-error');
  }
}

// يوقف الاستماع دون حذف المسودات
function stopVoice() {
  voiceOn = false;
  clearTimeout(voiceRestartTimer);
  voiceRestartTimer = null;
  const rec = voiceRec;
  voiceRec = null;
  setVoiceListening(false);
  if (rec) {
    try { rec.abort(); } catch (err) { /* المتصفح أنهاه أصلاً */ }
  }
}

const draftById = (id) => voiceDrafts.find((d) => d.id === Number(id));

function addVoiceDraft(text) {
  const phrase = String(text ?? '').trim();
  if (!phrase) return;
  voiceQuickEnds = 0;
  const parsed = parseTransaction(phrase);
  const draft = {
    id: ++voiceSeq,
    raw: phrase,
    type: parsed.type,
    amount: parsed.amount,
    currency: parsed.currency || APP_SETTINGS.defaultCurrency,
    toAmount: parsed.toAmount,
    toCurrency: parsed.toCurrency,
    category: parsed.category,
    note: parsed.note || '',
    date: new Date(),
  };
  voiceDrafts.push(draft);
  // الأحدث في الأعلى، ونضيف البطاقة دون إعادة رسم القائمة كاملة حتى لا يضيع مؤشر الكتابة
  $('voiceList').insertAdjacentHTML('afterbegin', draftCardHtml(draft));
  refreshVoiceSaveBtn();
}

function draftCardHtml(d) {
  const typeOpts = VOICE_TYPES.map(([value, label, cls]) => `
        <label class="${cls}"><input type="radio" name="vd${d.id}" value="${value}" data-draft-type data-id="${d.id}" ${d.type === value ? 'checked' : ''} /><span>${label}</span></label>`).join('');
  const catOpts = (CATEGORIES[d.type] || []).map((c) => `<option value="${esc(c)}" ${c === d.category ? 'selected' : ''}>${esc(c)}</option>`).join('');
  const savingsRow = d.type === 'savings' ? `
        <div class="vd-grid">
          <label class="vd-field"><span>المبلغ المستلم</span><input type="number" step="any" min="0" inputmode="decimal" value="${esc(d.toAmount ?? '')}" data-draft-field="toAmount" data-id="${d.id}" /></label>
          <label class="vd-field"><span>عملة المستلم</span><input type="text" list="currencyList" autocomplete="off" value="${esc(d.toCurrency ?? '')}" data-draft-field="toCurrency" data-id="${d.id}" /></label>
        </div>` : '';
  return `
    <article class="voice-draft" data-card="${d.id}">
      <header class="vd-head">
        <p class="vd-raw">«${esc(d.raw)}»</p>
        <button class="icon-btn vd-remove" type="button" data-draft-remove="${d.id}" aria-label="حذف هذه العملية">×</button>
      </header>
      <div class="seg-type vd-type" role="radiogroup" aria-label="نوع العملية">${typeOpts}
      </div>
      <div class="vd-grid">
        <label class="vd-field"><span>المبلغ</span><input type="number" step="any" min="0" inputmode="decimal" value="${esc(d.amount ?? '')}" placeholder="0" data-draft-field="amount" data-id="${d.id}" /></label>
        <label class="vd-field"><span>العملة</span><input type="text" list="currencyList" autocomplete="off" value="${esc(d.currency ?? '')}" data-draft-field="currency" data-id="${d.id}" /></label>
      </div>${savingsRow}
      <div class="vd-grid">
        <label class="vd-field"><span>التصنيف</span><select data-draft-field="category" data-id="${d.id}">${catOpts}</select></label>
        <label class="vd-field"><span>الغرض</span><input type="text" value="${esc(d.note)}" data-draft-field="note" data-id="${d.id}" /></label>
      </div>
    </article>`;
}

function renderVoiceDrafts() {
  $('voiceList').innerHTML = [...voiceDrafts].reverse().map(draftCardHtml).join('');
  refreshVoiceSaveBtn();
}

function refreshVoiceSaveBtn() {
  const n = voiceDrafts.length;
  const btn = $('voiceSaveBtn');
  btn.disabled = n === 0;
  btn.textContent = n === 0 ? 'لا توجد عمليات بعد' : `حفظ ${n} ${n === 1 ? 'عملية' : 'عمليات'}`;
}

// تغيير النوع أو التصنيف يعيد رسم البطاقة لأن قائمة التصنيفات تتغير
function onVoiceListChange(e) {
  const t = e.target;
  const d = draftById(t.dataset.id);
  if (!d) return;
  if (t.hasAttribute('data-draft-type')) {
    d.type = t.value;
    d.category = categoryForType(d.type, d.category);
    renderVoiceDrafts();
    return;
  }
  if (t.dataset.draftField === 'category') d.category = t.value;
}

// الكتابة في الحقول تحدّث المسودة مباشرة دون إعادة رسم
function onVoiceListInput(e) {
  const t = e.target;
  const field = t.dataset.draftField;
  if (!field || field === 'category') return;
  const d = draftById(t.dataset.id);
  if (!d) return;
  const raw = t.value.trim();
  if (field === 'amount' || field === 'toAmount') d[field] = raw === '' ? null : Number(raw);
  else d[field] = raw;
  // تزول علامة النقص عندما تصبح البطاقة صالحة، ولا تظهر أثناء الكتابة
  if (!validate(draftData(d))) t.closest('[data-card]')?.classList.remove('is-invalid');
}

function onVoiceListClick(e) {
  const btn = e.target.closest('[data-draft-remove]');
  if (!btn) return;
  voiceDrafts = voiceDrafts.filter((d) => d.id !== Number(btn.dataset.draftRemove));
  renderVoiceDrafts();
}

function draftData(d) {
  const sv = d.type === 'savings';
  return {
    type: d.type,
    amount: d.amount === null ? 0 : Number(d.amount),
    currency: (d.currency || '').trim(),
    toAmount: sv && d.toAmount !== null ? Number(d.toAmount) : null,
    toCurrency: sv && d.toCurrency ? d.toCurrency.trim() : null,
    category: d.category,
    note: (d.note || '').trim(),
    date: d.date,
  };
}

// تعليم البطاقات الناقصة (بلا مبلغ صحيح أو عملة)
function markInvalidVoiceDrafts() {
  document.querySelectorAll('#voiceList [data-card]').forEach((el) => {
    const d = draftById(el.dataset.card);
    el.classList.toggle('is-invalid', Boolean(d) && Boolean(validate(draftData(d))));
  });
}

// يحفظ كل العمليات الصالحة دفعة واحدة، ويبقي غير المكتملة لتصححها
async function saveVoiceDrafts() {
  if (!currentUser || voiceDrafts.length === 0) return;

  const ready = [];
  let problem = null;
  for (const d of voiceDrafts) {
    const data = draftData(d);
    const error = validate(data);
    if (error) problem = problem ?? error;
    else ready.push({ d, data });
  }
  markInvalidVoiceDrafts();

  if (ready.length === 0) {
    showToast(`${problem}. عدّل العملية المعلّمة ثم احفظ`, true);
    return;
  }

  setBusy('voiceSaveBtn', true);
  try {
    const batch = writeBatch(db);
    for (const { data } of ready) {
      batch.set(doc(txCol()), {
        type: data.type,
        amount: data.amount,
        currency: data.currency,
        toAmount: data.toAmount,
        toCurrency: data.toCurrency,
        category: data.category,
        note: data.note,
        date: Timestamp.fromDate(data.date),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();

    const savedIds = new Set(ready.map(({ d }) => d.id));
    voiceDrafts = voiceDrafts.filter((d) => !savedIds.has(d.id));
    state.month = monthKeyOf(ready[ready.length - 1].data.date);
    const count = ready.length;
    const word = count === 1 ? 'عملية' : 'عمليات';
    if (voiceDrafts.length === 0) {
      renderVoiceDrafts();
      showToast(`تم حفظ ${count} ${word} ✓`);
      closeSheets();
    } else {
      showToast(`تم حفظ ${count} ${word}، وبقيت ${voiceDrafts.length} تحتاج إكمالاً`, true);
      renderVoiceDrafts();
      markInvalidVoiceDrafts();
    }
  } catch (err) {
    showToast(friendlyError(err), true);
  } finally {
    setBusy('voiceSaveBtn', false);
  }
}

// تعبئة الحقول من نص مكتوب، دون حفظ، لتراجعها ثم تضغط حفظ
function fillFromText(text) {
  const parsed = parseTransaction(text);
  fillFormFromSpeech(parsed);

  if (parsed.amount === null) {
    setMicStatus('لم أجد مبلغاً في النص. اكتب الرقم بوضوح، مثل: «خمسين ليرة».', 'is-error');
    return;
  }
  setMicStatus('تمت تعبئة الحقول ✓ راجعها ثم اضغط حفظ', 'is-ok');
}

// ---------- أدوات واجهة ----------

// ---------- تثبيت التطبيق على الموبايل ----------

let deferredInstall = null;
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstall = e;
  renderInstallBar();
});

window.addEventListener('appinstalled', () => {
  deferredInstall = null;
  renderInstallBar();
});

// شريط التثبيت يظهر على الهاتف فقط، ويختفي بعد التثبيت أو عند الإخفاء
function renderInstallBar() {
  const bar = $('installBar');
  if (!bar) return;
  const dismissed = localStorage.getItem('installDismissed') === '1';
  const canShow = currentUser && !isStandalone() && !dismissed && (deferredInstall || isIOS());
  if (!canShow) {
    bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  if (deferredInstall) {
    $('installText').textContent = 'ثبّت مصاريفي على شاشة موبايلك لتفتحه بضغطة واحدة.';
    $('installBtn').classList.remove('hidden');
  } else {
    $('installText').textContent = 'على iPhone: اضغط زر المشاركة في Safari ثم «إضافة إلى الشاشة الرئيسية».';
    $('installBtn').classList.add('hidden');
  }
}

async function onInstallClick() {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  await deferredInstall.userChoice;
  deferredInstall = null;
  renderInstallBar();
}

function onInstallDismiss() {
  localStorage.setItem('installDismissed', '1');
  renderInstallBar();
}

$('installBtn')?.addEventListener('click', onInstallClick);
$('installDismiss')?.addEventListener('click', onInstallDismiss);

function setBusy(id, busy) {
  const el = $(id);
  if (el) el.disabled = busy;
}

// action: زر اختياري داخل الرسالة مثل «تراجع» تبقى الرسالة معه لفترة أطول
function showToast(message, isError = false, action = null) {
  const el = $('toast');
  el.textContent = '';
  el.append(message);
  if (action) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action';
    btn.textContent = action.label;
    btn.addEventListener('click', () => {
      el.classList.remove('show');
      action.onClick();
    });
    el.append(btn);
  }
  el.className = 'toast show' + (isError ? ' error' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), action ? 6000 : 3000);
}

function initUI() {
  injectIcons();

  $('currencyList').innerHTML = APP_SETTINGS.currencies.map((c) => `<option value="${esc(c)}"></option>`).join('');

  $('loginForm').addEventListener('submit', onLogin);
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSheets();
  });

  $('prevMonth').addEventListener('click', () => changeMonth(-1));
  $('nextMonth').addEventListener('click', () => changeMonth(1));
  $('avatarBtn').addEventListener('click', openSettings);
  $('fabAdd').addEventListener('click', () => openEntry({ type: 'expense' }));
  $('txSearch').addEventListener('input', (e) => {
    state.txQuery = e.target.value;
    renderTransactions();
  });
  $('addDebtBtn').addEventListener('click', () => openDebtSheet(null));

  // الصوت
  $('micBtn').addEventListener('click', openVoiceSheet);
  $('parseBtn').addEventListener('click', () => fillFromText($('transcript').value));
  $('voiceBtn').addEventListener('click', toggleVoice);
  $('voiceSaveBtn').addEventListener('click', saveVoiceDrafts);
  $('voiceList').addEventListener('click', onVoiceListClick);
  $('voiceList').addEventListener('change', onVoiceListChange);
  $('voiceList').addEventListener('input', onVoiceListInput);
  if (!SpeechRecognitionCtor) {
    $('micBtn').disabled = true;
    setMicStatus('المتصفح لا يدعم التعرف على الصوت. استخدم Chrome أو Edge، أو اكتب النص يدوياً.', 'is-error');
  }

  // نافذة العملية
  document.querySelectorAll('input[name="txType"]').forEach((radio) => {
    radio.addEventListener('change', onTypeChange);
  });
  $('txForm').addEventListener('submit', onSaveTransaction);
  $('swapBtn').addEventListener('click', swapSavingsFields);
  $('deleteTxBtn').addEventListener('click', deleteEditingTx);

  // الديون
  $('debtForm').addEventListener('submit', onSaveDebt);
  $('deleteDebtBtn').addEventListener('click', () => {
    if (editingDebtId) deleteDebt(editingDebtId);
  });
  $('settleForm').addEventListener('submit', onSaveSettlement);
  $('settleFullBtn').addEventListener('click', () => {
    const d = settleTarget();
    if (d) $('settleAmount').value = d.remaining;
  });

  // الإعدادات
  $('saveLimitsBtn').addEventListener('click', onSaveSettings);
  $('logoutBtn').addEventListener('click', () => {
    closeSheets();
    signOut(auth);
  });

  showPage('home');
}

// ---------- التشغيل (في آخر الملف بعد تعريف كل الثوابت) ----------

const configReady = Boolean(firebaseConfig?.apiKey) && !String(firebaseConfig.apiKey).startsWith('PASTE_');

injectIcons();

if (!configReady) {
  $('loginView').classList.add('hidden');
  $('setupView').classList.remove('hidden');
} else {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  initUI();
  onAuthStateChanged(auth, onAuthChanged);
}
