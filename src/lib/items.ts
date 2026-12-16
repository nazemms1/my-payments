// المخصصات: بنود متكررة مثل «السيارة» أو «الكهرباء»، تُضاف عليها عمليات بمبالغ وتواريخ وملاحظات.
// لا تُخزَّن كمجموعة منفصلة، بل تُستنتج من عمليات المصروف التي تحمل اسم المخصص،
// فإنشاء مخصص جديد يحدث تلقائياً مع أول عملية تحمل اسمه.
import type { Transaction } from '../types';
import { monthKeyOf, toBase } from './finance';
import { normalizeArabic } from './parser';

export const ITEM_MAX_LENGTH = 40;

/** اسم المخصص بعد توحيد المسافات وإزالة الفراغات الطرفية */
export function cleanItemName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

/** مفتاح المقارنة: يتجاهل الحروف الكبيرة والتشكيل وأشكال الألف والياء والتاء المربوطة */
export function itemKey(raw: string): string {
  return normalizeArabic(cleanItemName(raw));
}

export interface ItemSummary {
  /** الاسم كما كُتب في آخر عملية للمخصص */
  name: string;
  /** عدد عمليات المخصص في كل الأشهر */
  count: number;
  /** إجمالي المخصص في كل الأشهر بالليرة. العمليات بعملات لا تُحوَّل تُستبعد من الإجمالي */
  total: number;
  /** عدد عمليات المخصص في الشهر المعروض */
  monthCount: number;
  /** إجمالي المخصص في الشهر المعروض بالليرة */
  monthTotal: number;
  /** تاريخ آخر عملية، ويُستخدم لترتيب المخصصات حسب الاستخدام */
  lastDate: Date;
  /** تصنيف آخر عملية، ليُقترح عند اختيار المخصص */
  lastCategory: string;
}

/**
 * يجمع عمليات المصروف التي تحمل مخصصاً، لكل مخصص: عدد العمليات والإجمالي بالليرة،
 * وإجمال الشهر المعروض. الديون لا تدخل المخصصات لأنها تُدار في صفحة الديون.
 */
export function summarizeItems(txs: readonly Transaction[], month: string, fxRate: number): ItemSummary[] {
  const map = new Map<string, ItemSummary>();

  for (const tx of txs) {
    if (tx.type !== 'expense' || tx.isDebt || !tx.item) continue;
    const key = itemKey(tx.item);
    if (!key) continue;

    const base = toBase(tx.amount, tx.currency, tx.rate || fxRate);
    const inMonth = monthKeyOf(tx.date) === month;

    let item = map.get(key);
    if (!item) {
      item = {
        name: cleanItemName(tx.item),
        count: 0,
        total: 0,
        monthCount: 0,
        monthTotal: 0,
        lastDate: tx.date,
        lastCategory: tx.category,
      };
      map.set(key, item);
    }

    // الاسم والتصنيف المقترح من أحدث عملية، لا من أول عملية تصادفها
    if (tx.date.getTime() >= item.lastDate.getTime()) {
      item.lastDate = tx.date;
      item.name = cleanItemName(tx.item);
      item.lastCategory = tx.category;
    }

    item.count += 1;
    if (base !== null) item.total += base;
    if (inMonth) {
      item.monthCount += 1;
      if (base !== null) item.monthTotal += base;
    }
  }

  return [...map.values()];
}

/** المخصص الموجود الذي يطابق الاسم المكتوب، أو undefined إن كان الاسم جديداً */
export function findItem(raw: string, items: readonly ItemSummary[]): ItemSummary | undefined {
  const key = itemKey(raw);
  if (!key) return undefined;
  return items.find((item) => itemKey(item.name) === key);
}

/**
 * الاسم الذي يُحفظ به المخصص: إن طابق مخصصاً موجوداً يُستخدم اسمه الأصلي،
 * حتى لا تتكرر «السيارة» و«السيارة » كمخصصين. وإن كان جديداً يُحفظ كما كُتب بعد التنظيف.
 */
export function resolveItemName(raw: string, items: readonly ItemSummary[]): string | null {
  const name = cleanItemName(raw);
  if (!name) return null;
  return findItem(name, items)?.name ?? name;
}
