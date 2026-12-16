// src/lib/parser.ts
import type { TxType } from '../types';
// يحوّل جملة عربية (منطوقة أو مكتوبة) إلى عملية مالية منظّمة:
// النوع (دخل / مصروف / ادخار)، المبلغ، العملة، التصنيف، والغرض.
// منطق خالص بلا DOM ولا Firebase، لذلك يمكن اختباره بسهولة.

// ---------- توحيد النص ----------

const DIGIT_MAP: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

export function toWesternDigits(text: string): string {
  return String(text).replace(/[٠-٩۰-۹]/g, (d) => DIGIT_MAP[d]);
}

// توحيد الكلمة للمقارنة: إزالة التشكيل والتطويل، وتوحيد أشكال الألف والياء والتاء المربوطة
export function normalizeArabic(word: string): string {
  return toWesternDigits(word)
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ئ/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .trim();
}

function buildMap<V>(entries: ReadonlyArray<readonly [readonly string[], V]>): Map<string, V> {
  const map = new Map<string, V>();
  for (const [words, value] of entries) {
    for (const word of words) map.set(normalizeArabic(word), value);
  }
  return map;
}

// ---------- الأرقام المكتوبة بالحروف ----------

const UNITS = buildMap([
  [['واحد', 'واحدة'], 1],
  [['اثنين', 'اثنان', 'اثنتين', 'اتنين', 'اتنان', 'اتنتين', 'اثنا', 'اثني'], 2],
  [['ثلاثة', 'ثلاث', 'تلاتة', 'تلات'], 3],
  [['أربعة', 'أربع'], 4],
  [['خمسة', 'خمس'], 5],
  [['ستة', 'ست'], 6],
  [['سبعة', 'سبع'], 7],
  [['ثمانية', 'ثمان', 'تمانية', 'تمان'], 8],
  [['تسعة', 'تسع'], 9],
  [['عشرة', 'عشر'], 10],
]);

// الأرقام 11-19 باللهجة الشامية: حداشر، تلتاشر، خمستاشر...
const TEENS = buildMap([
  [['حداشر', 'احداشر'], 11], [['اتناشر', 'اثناشر'], 12], [['تلتاشر', 'ثلاثتاشر'], 13],
  [['اربعتاشر', 'أربعتاشر'], 14], [['خمستاشر'], 15], [['ستاشر'], 16],
  [['سبعتاشر'], 17], [['تمنتاشر', 'ثمنتاشر'], 18], [['تسعتاشر'], 19],
]);

const TENS = buildMap([
  [['عشرين'], 20], [['ثلاثين', 'تلاتين'], 30], [['أربعين'], 40], [['خمسين'], 50],
  [['ستين'], 60], [['سبعين'], 70], [['ثمانين'], 80], [['تسعين'], 90],
]);

const HUNDREDS = buildMap([
  [['مئتين', 'مائتين', 'ميتين'], 200],
  [['ثلاثمائة', 'ثلاثمية', 'تلتمية', 'تلتمائة'], 300],
  [['أربعمائة', 'أربعمية'], 400],
  [['خمسمائة', 'خمسمية'], 500],
  [['ستمائة', 'ستمية'], 600],
  [['سبعمائة', 'سبعمية'], 700],
  [['ثمانمائة', 'ثمانمية'], 800],
  [['تسعمائة', 'تسعمية'], 900],
]);

const TWO_THOUSANDS = buildMap([[['ألفين', 'ألفان'], 2000]]);
const HUNDRED_MULT = buildMap([[['مئة', 'مائة', 'مية', 'ميت'], 100]]);
const THOUSAND_MULT = buildMap([[['ألف', 'آلاف'], 1000]]);

// ---------- العملات ----------

const CURRENCIES = new Map<string, string>();
function addCurrency(label: string, words: readonly string[]): void {
  for (const w of words) CURRENCIES.set(normalizeArabic(w), label);
}
// العملتان المعتمدتان في التطبيق: الليرة السورية والدولار الأمريكي
addCurrency('ليرة سورية', ['ليرة', 'ليرات', 'ل.س']);
addCurrency('دولار', ['دولار', 'دولارات', 'دولارا', '$', 'usd']);

// ---------- كلمات الدلالة على النوع والتصنيف ----------

const SAVINGS_WORDS = ['ادخار', 'ادخرت', 'مدخرات', 'مدخراتي', 'توفير', 'وفرت', 'حطيت', 'تصريف', 'صرف عملة', 'صرفت عملة'];
const INCOME_WORDS = ['راتب', 'راتبي', 'معاش', 'معاشي', 'دخل', 'استلمت', 'استلام', 'وصلني', 'وصلتني', 'ايداع', 'اودعت', 'اضفت', 'حولوا', 'مكافأة', 'ايراد', 'ربح', 'قبضت', 'قبضنا', 'جتني', 'جاني', 'حولتلي'];
const BUY_WORDS = ['شريت', 'اشتريت', 'شراء', 'اشتري'];
const CONVERT_WORDS = ['حولت', 'تحويل', 'صرفت', 'بدلت'];
const GOLD_WORDS = ['ذهب', 'جرام', 'سبيكة'];
const SALARY_WORDS = ['راتب', 'راتبي', 'معاش', 'معاشي'];

const EXPENSE_CATEGORIES: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['طعام ومطاعم', ['اكل', 'طعام', 'مطعم', 'مطاعم', 'بقالة', 'سوبرماركت', 'قهوة', 'كافيه', 'غداء', 'عشاء', 'فطور', 'وجبة', 'شاورما', 'بيتزا', 'مخبز', 'خضار', 'فواكه', 'مشروبات', 'خبز', 'فرن', 'فلافل', 'سندويشة', 'سندويش', 'بوظة', 'حلويات', 'عصير', 'ماركت']],
  ['مواصلات', ['مواصلات', 'بنزين', 'وقود', 'تاكسي', 'اوبر', 'كريم', 'سيارة', 'صيانة', 'باص', 'قطار', 'مترو', 'بترول', 'موقف', 'سرفيس', 'سرفس', 'كازية', 'تكسي']],
  ['فواتير وخدمات', ['فاتورة', 'فواتير', 'كهرباء', 'ماء', 'مويه', 'انترنت', 'نت', 'جوال', 'اتصالات', 'شحن', 'خدمات', 'كهربا', 'مازوت', 'غاز', 'مي', 'تلفون', 'موبايل']],
  ['إيجار وسكن', ['ايجار', 'اجار', 'سكن', 'شقة']],
  ['تسوق', ['تسوق', 'مول', 'متجر', 'سوق', 'مشتريات', 'دكان', 'بسطة']],
  ['ملابس', ['ملابس', 'لبس', 'حذاء', 'جزمة', 'قميص', 'بنطلون', 'فستان']],
  ['صحة', ['دواء', 'ادوية', 'صيدلية', 'دكتور', 'طبيب', 'مستشفى', 'عيادة', 'صحة', 'تحليل', 'دوا']],
  ['ترفيه وسفر', ['سينما', 'ترفيه', 'لعب', 'رحلة', 'سفر', 'فندق', 'تذكرة', 'تذاكر', 'حفلة', 'سهرة', 'نرجيلة']],
  ['تعليم', ['تعليم', 'دورة', 'كورس', 'كتاب', 'كتب', 'مدرسة', 'جامعة', 'قرطاسية']],
  ['هدايا', ['هدية', 'هدايا', 'عيدية']],
];

// التصنيفات المتاحة في القائمة المنسدلة حسب النوع
export const CATEGORIES: Record<TxType, string[]> = {
  expense: [...EXPENSE_CATEGORIES.map(([name]) => name), 'أخرى'],
  income: ['راتب', 'دخل إضافي', 'أخرى'],
  savings: ['ادخار عام', 'ذهب', 'أخرى'],
  exchange: ['تصريف عملة'],
  adjustment: ['تسوية الرصيد'],
};

// التصنيف بعد تغيير نوع العملية يدوياً: يبقى إن كان مناسباً للنوع الجديد، وإلا يصبح «أخرى»
export function categoryForType(type: TxType, category: string): string {
  const list = CATEGORIES[type] || [];
  if (list.includes(category)) return category;
  return list[list.length - 1] ?? '';
}

// كلمات تُحذف من "الغرض" لأنها أفعال أو حروف جر
const STOP_WORDS = new Set([
  'صرفت', 'صرف', 'دفعت', 'دفع', 'شريت', 'اشتريت', 'على', 'عن', 'في', 'من',
  'الى', 'ب', 'ل', 'و', 'حولت', 'ادخرت', 'استلمت', 'وصلني', 'اضفت', 'سعودي', 'سعودية', 'سورية', 'سوري', 'امريكي', 'أمريكي', 'قبضت', 'بدلت',
].map(normalizeArabic));

// ---------- الأدوات الداخلية ----------

const PREFIXES = ['وال', 'بال', 'فال', 'وبال', 'ال', 'وب', 'و', 'ب', 'ل', 'ف'];
const NUMBER_PREFIXES = ['وب', 'و', 'ب'];

// كلمة واحدة مع أشكالها بدون أدوات الربط (ال، و، ب...) مثل: بالبنزين → البنزين → بنزين
function variantsOf(norm: string): string[] {
  const out = [norm];
  for (const p of PREFIXES) {
    if (norm.startsWith(p) && norm.length - p.length >= 2) out.push(norm.slice(p.length));
  }
  return out;
}

function numberCandidates(norm: string): string[] {
  const out = [norm];
  for (const p of NUMBER_PREFIXES) {
    if (norm.startsWith(p) && norm.length - p.length >= 2) out.push(norm.slice(p.length));
  }
  return out;
}

function hasTerm(norms: readonly string[], term: string): boolean {
  const parts = normalizeArabic(term).split(' ');
  if (parts.length > 1) {
    return norms.some((_, i) => parts.every((p, j) => norms[i + j] === p));
  }
  return norms.some((n) => variantsOf(n).includes(parts[0]));
}

const hasAny = (norms: readonly string[], terms: readonly string[]): boolean => terms.some((t) => hasTerm(norms, t));

function currencyOf(norm: string): string | null {
  for (const v of variantsOf(norm)) {
    if (CURRENCIES.has(v)) return CURRENCIES.get(v) ?? null;
  }
  return null;
}

// تقسيم النص إلى كلمات مع الحفاظ على شكلها الأصلي (للعرض في الغرض)
function tokenize(text: string): string[] {
  const cleaned = toWesternDigits(text)
    .replace(/[ً-ٰٟ]/g, '') // إزالة التشكيل أولاً حتى لا تنكسر الكلمات
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1') // 1,500 → 1500
    .replace(/([$€])/g, ' $1 ')
    .replace(/(\d)([^\d\s.$€])/g, '$1 $2') // 25ريال → 25 ريال
    .replace(/([^\d\s.$€])(\d)/g, '$1 $2')
    .replace(/[^\p{L}\p{N}\s.$€]+/gu, ' ');
  return cleaned
    .split(/\s+/)
    .map((t) => t.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean);
}

// ---------- قراءة الأرقام ----------

type NumberMatch = { kind: 'add'; value: number; len: number } | { kind: 'hundred' | 'thousand'; len: number };

function matchNumberAt(tokens: string[], i: number): NumberMatch | null {
  const word = normalizeArabic(tokens[i]);
  const next = i + 1 < tokens.length ? normalizeArabic(tokens[i + 1]) : '';
  const nextIsTen = next === 'عشر' || next === 'عشره';

  for (const c of numberCandidates(word)) {
    if (/^\d+(\.\d+)?$/.test(c)) return { kind: 'add', value: Number(c), len: 1 };
    if (nextIsTen && (c === 'احد' || c === 'احدي')) return { kind: 'add', value: 11, len: 2 };
    if (UNITS.has(c)) {
      const v = UNITS.get(c) ?? 0;
      // "خمسة عشر" = 15
      return nextIsTen && v <= 9 ? { kind: 'add', value: v + 10, len: 2 } : { kind: 'add', value: v, len: 1 };
    }
    if (TENS.has(c)) return { kind: 'add', value: TENS.get(c) ?? 0, len: 1 };
    if (TEENS.has(c)) return { kind: 'add', value: TEENS.get(c) ?? 0, len: 1 };
    if (HUNDREDS.has(c)) return { kind: 'add', value: HUNDREDS.get(c) ?? 0, len: 1 };
    if (TWO_THOUSANDS.has(c)) return { kind: 'add', value: 2000, len: 1 };
    if (HUNDRED_MULT.has(c)) return { kind: 'hundred', len: 1 };
    if (THOUSAND_MULT.has(c)) return { kind: 'thousand', len: 1 };
  }
  return null;
}

// يقرأ مجموعة أرقام متتالية: "ثلاثة آلاف و خمسمية" = 3500
interface NumberGroup {
  value: number;
  start: number;
  end: number;
}

function readNumberGroup(tokens: string[], start: number): NumberGroup {
  let total = 0;
  let current = 0;
  let i = start;
  let end = start;

  while (i < tokens.length) {
    const m = matchNumberAt(tokens, i);
    if (!m) {
      // "و" بين رقمين مثل: خمسة و عشرين
      const isJoiner = normalizeArabic(tokens[i]) === 'و' && i + 1 < tokens.length && matchNumberAt(tokens, i + 1);
      if (!isJoiner) break;
      i += 1;
      continue;
    }
    if (m.kind === 'add') current += m.value;
    else if (m.kind === 'hundred') current = (current || 1) * 100;
    else {
      total += (current || 1) * 1000;
      current = 0;
    }
    i += m.len;
    end = i - 1;
  }
  return { value: total + current, start, end };
}

function findNumberGroups(tokens: string[]): NumberGroup[] {
  const groups: NumberGroup[] = [];
  for (let i = 0; i < tokens.length; ) {
    if (matchNumberAt(tokens, i)) {
      const group = readNumberGroup(tokens, i);
      groups.push(group);
      i = group.end + 1;
    } else {
      i += 1;
    }
  }
  return groups;
}

// ---------- تحديد النوع والتصنيف ----------

function detectType(norms: readonly string[], currencyCount: number): TxType {
  if (hasAny(norms, SAVINGS_WORDS)) return 'savings';
  if (hasAny(norms, INCOME_WORDS)) return 'income';
  if (hasAny(norms, BUY_WORDS) && (currencyCount > 0 || hasAny(norms, GOLD_WORDS))) {
    // شراء عملة بعملة أخرى تصريف، وشراء الذهب أو غيره من الأصول ادخار
    if (hasAny(norms, GOLD_WORDS)) return 'savings';
    return currencyCount >= 2 ? 'exchange' : 'savings';
  }
  if (hasAny(norms, CONVERT_WORDS) && currencyCount >= 2) return 'exchange';
  return 'expense';
}

function pickCategory(type: TxType, norms: readonly string[]): string {
  if (type === 'income') return hasAny(norms, SALARY_WORDS) ? 'راتب' : 'دخل إضافي';
  if (type === 'exchange') return 'تصريف عملة';

  if (type === 'savings') {
    if (hasAny(norms, GOLD_WORDS)) return 'ذهب';
    return 'ادخار عام';
  }

  for (const [name, words] of EXPENSE_CATEGORIES) {
    if (hasAny(norms, words)) return name;
  }
  return 'أخرى';
}

// ---------- الدالة الرئيسية ----------

/**
 * يحلل جملة مثل "صرفت خمسة وعشرين ليرة على الغداء" ويعيد:
 * { type, amount, currency, toAmount, toCurrency, category, note, raw }
 *
 * للادخار/التصريف: amount و currency = ما دفعته، toAmount و toCurrency = ما استلمته.
 */
export interface ParsedTransaction {
  type: TxType;
  amount: number | null;
  currency: string | null;
  toAmount: number | null;
  toCurrency: string | null;
  category: string;
  note: string;
  raw: string;
}

export function parseTransaction(input: unknown): ParsedTransaction {
  const raw = String(input ?? '').trim();
  const tokens = tokenize(raw);
  const norms = tokens.map(normalizeArabic);

  const groups = findNumberGroups(tokens);
  const nums = groups.map((g) => g.value);

  const used = new Set<number>();
  for (const g of groups) {
    for (let i = g.start; i <= g.end; i++) used.add(i);
  }

  const currencies: string[] = [];
  norms.forEach((n, i) => {
    const label = currencyOf(n);
    if (label) {
      currencies.push(label);
      used.add(i);
    }
  });

  const type = detectType(norms, currencies.length);
  const gold = hasAny(norms, GOLD_WORDS);
  const buy = hasAny(norms, BUY_WORDS);

  let amount: number | null = null;
  let currency: string | null = null;
  let toAmount: number | null = null;
  let toCurrency: string | null = null;

  // التصريف يُحلَّل كالتحويل: ما دفعته أولاً وما استلمته ثانياً
  if (type === 'savings' || type === 'exchange') {
    if (buy) {
      // "شريت <الشيء> بـ <السعر>": الرقم الأول هو ما اشتريته، والأخير هو ما دفعته
      if (nums.length >= 2) {
        toAmount = nums[0];
        amount = nums[nums.length - 1];
      } else {
        amount = nums[0] ?? null;
      }
      currency = currencies[currencies.length - 1] ?? null;
      toCurrency = gold ? 'ذهب' : (currencies.length >= 2 ? currencies[0] : null);
    } else {
      // "حولت <ما دفعت> إلى <ما استلمت>"
      amount = nums[0] ?? null;
      toAmount = nums[1] ?? null;
      currency = currencies[0] ?? null;
      toCurrency = currencies[1] ?? (gold ? 'ذهب' : null);
    }
  } else {
    amount = nums[0] ?? null;
    currency = currencies[0] ?? null;
  }

  const note = tokens
    .filter((_, i) => !used.has(i) && !STOP_WORDS.has(norms[i]))
    .join(' ');

  return {
    type,
    amount,
    currency,
    toAmount,
    toCurrency,
    category: pickCategory(type, norms),
    note,
    raw,
  };
}
