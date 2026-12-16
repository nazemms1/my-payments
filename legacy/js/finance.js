// js/finance.js
// حسابات مالية خالصة: بدون DOM ولا Firebase، لذلك يمكن اختبارها بسهولة.
// كل العمليات تُمرَّر إليها كمصفوفة، والتاريخ يكون كائن Date.

const DAY_MS = 24 * 60 * 60 * 1000;

const moneyFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export const formatMoney = (n) => moneyFmt.format(Number(n) || 0);

const sumBy = (list, pick) => list.reduce((s, x) => s + (Number(pick(x)) || 0), 0);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

// ---------- التواريخ ----------

export function monthKeyOf(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

// ينقل مفتاح الشهر (YYYY-MM) بعدد من الأشهر
export function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  return monthKeyOf(new Date(y, m - 1 + delta, 1));
}

// عدد الأيام بين تاريخين (موجب إذا كان `to` بعد `from`)
export function daysBetween(from, to) {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / DAY_MS);
}

// ---------- المحفظة والإحصاءات ----------

// رصيد المحفظة الكلي لعملة (يشمل الديون لأنها تمس النقد فعلاً)
export function walletBalance(txs, currency) {
  let balance = 0;
  for (const t of txs) {
    if (t.currency !== currency) continue;
    const amount = Number(t.amount) || 0;
    balance += t.type === 'income' ? amount : -amount;
  }
  return balance;
}

// إحصاءات شهر محدد لعملة محددة (الديون مستبعدة لأنها ليست دخلاً ولا مصروفاً)
export function monthStats(txs, key, currency) {
  const list = txs.filter((t) => t.currency === currency && monthKeyOf(t.date) === key);
  const incomeList = list.filter((t) => t.type === 'income' && !t.isDebt);
  const expenseList = list.filter((t) => t.type === 'expense' && !t.isDebt);
  const savingsList = list.filter((t) => t.type === 'savings' && !t.isDebt);

  const income = sumBy(incomeList, (t) => t.amount);
  const expense = sumBy(expenseList, (t) => t.amount);
  const saved = sumBy(savingsList, (t) => t.amount);

  const byCategory = new Map();
  for (const t of expenseList) {
    const name = t.category || 'أخرى';
    byCategory.set(name, (byCategory.get(name) || 0) + Number(t.amount));
  }
  const categories = [...byCategory.entries()]
    .map(([name, amount]) => ({ name, amount, pct: expense > 0 ? (amount / expense) * 100 : 0 }))
    .sort((a, b) => b.amount - a.amount);

  return { income, expense, saved, remaining: income - expense - saved, categories, count: list.length };
}

// المدخرات الإجمالية لعملة، والمقتنيات (ما تم شراؤه أو تصريفه إليه)
export function savingsTotals(txs, currency) {
  const total = sumBy(
    txs.filter((t) => t.type === 'savings' && !t.isDebt && t.currency === currency),
    (t) => t.amount,
  );
  const holdings = {};
  for (const t of txs) {
    if (t.type === 'savings' && t.toCurrency && Number(t.toAmount) > 0) {
      holdings[t.toCurrency] = (holdings[t.toCurrency] || 0) + Number(t.toAmount);
    }
  }
  return { total, holdings };
}

// خطة الشهر: الصرف اليومي المسموح، والأيام المتبقية، والمتوقع بنهاية الشهر
// المسموح يومياً = الميزانية الشهرية مقسومة على أيام الشهر كاملة، فيبقى ثابتاً طوال الشهر
export function monthPlan({ key, today, spent, budget = 0 }) {
  const [y, m] = key.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const todayKey = monthKeyOf(today);
  const current = key === todayKey;
  const past = key < todayKey;

  const elapsed = current ? today.getDate() : past ? daysInMonth : 0;
  const daysLeft = current ? daysInMonth - today.getDate() + 1 : 0; // يشمل اليوم
  const projected = elapsed > 0 ? (current ? (spent / elapsed) * daysInMonth : spent) : null;
  const remainingBudget = budget > 0 ? budget - spent : null;
  const dailyAllowance = current && budget > 0 ? budget / daysInMonth : null;
  const usedPct = budget > 0 ? (spent / budget) * 100 : null;

  return { daysInMonth, elapsed, daysLeft, current, past, projected, remainingBudget, dailyAllowance, usedPct };
}

// ---------- الديون ----------

// تقدم الدين: المدفوع من عمليات السداد، والمتبقي، وأيام الاستحقاق
export function debtProgress(debt, txs, today) {
  const paid = sumBy(
    txs.filter((t) => t.debtId === debt.id && t.debtRole === 'pay'),
    (t) => t.amount,
  );
  const remaining = Math.max(0, debt.amount - paid);
  const pct = debt.amount > 0 ? Math.min(100, (paid / debt.amount) * 100) : 0;
  const daysLeft = debt.dueDate ? daysBetween(today, debt.dueDate) : null;
  return { ...debt, paid, remaining, pct, settled: remaining < 0.005, daysLeft };
}

// ماذا يحدث لحركة الدين النقدية عند الحفظ: إنشاء، أو تعديل لحركة موجودة، أو حذفها، أو لا شيء
export function cashEntryAction(hasOpenEntry, moveCash) {
  if (moveCash) return hasOpenEntry ? 'update' : 'create';
  return hasOpenEntry ? 'delete' : 'none';
}

// ---------- التنبيهات ----------

export const LEVEL_ORDER = { danger: 0, warn: 1, info: 2, ok: 3 };

/**
 * يعيد قائمة تنبيهات مرتبة من الأخطر إلى الأقل:
 * danger = مرحلة خطرة، warn = تحذير مبكر، info = ملاحظة، ok = مستقر
 */
export function computeAlerts({ stats, plan, wallet, reserve = 0, budget = 0, warnPct = 75, dangerPct = 90, debts = [] }) {
  const alerts = [];

  // 1) الإنفاق مقابل الميزانية (أو مقابل الدخل إن لم تُحدد ميزانية)
  const base = budget > 0 ? budget : stats.income;
  const basis = budget > 0 ? 'الميزانية' : 'دخل الشهر';
  if (base > 0) {
    const pct = (stats.expense / base) * 100;
    if (pct >= 100) {
      alerts.push({
        level: 'danger',
        title: `تجاوزت ${basis}`,
        text: `صرفت ${formatMoney(stats.expense)} من أصل ${formatMoney(base)}.`,
      });
    } else if (pct >= dangerPct) {
      alerts.push({
        level: 'danger',
        title: 'وصلت إلى المرحلة الخطرة',
        text: `استهلكت ${Math.floor(pct)}% من ${basis}، والمتبقي ${formatMoney(base - stats.expense)}.`,
      });
    } else if (pct >= warnPct) {
      alerts.push({
        level: 'warn',
        title: 'اقتربت من الحد',
        text: `استهلكت ${Math.floor(pct)}% من ${basis}. خفف المصاريف غير الضرورية.`,
      });
    }

    // توقع بنهاية الشهر بالوتيرة الحالية
    if (plan.current && budget > 0 && plan.projected > budget && pct < 100) {
      alerts.push({
        level: 'warn',
        title: 'بوتيرتك الحالية ستتجاوز الميزانية',
        text: `متوقع أن تصل المصاريف إلى ${formatMoney(plan.projected)} بنهاية الشهر.`,
      });
    }
  }

  // 2) الاحتياطي
  if (reserve > 0) {
    if (wallet < reserve) {
      alerts.push({
        level: 'danger',
        title: 'الرصيد دون الاحتياطي',
        text: `رصيدك ${formatMoney(wallet)} والحد الأدنى للاحتياطي ${formatMoney(reserve)}.`,
      });
    } else if (wallet < reserve * 1.2) {
      alerts.push({
        level: 'warn',
        title: 'الرصيد يقترب من الاحتياطي',
        text: `رصيدك ${formatMoney(wallet)} قريب من الحد الأدنى ${formatMoney(reserve)}.`,
      });
    }
  }

  // 3) الديون المستحقة
  for (const d of debts) {
    if (d.settled || d.daysLeft === null) continue;
    if (d.direction === 'borrowed') {
      if (d.daysLeft < 0) {
        alerts.push({ level: 'danger', title: `دين متأخر: ${d.person}`, text: `تجاوز موعد السداد بـ ${-d.daysLeft} يوم. المتبقي ${formatMoney(d.remaining)}.` });
      } else if (d.daysLeft <= 7) {
        const when = d.daysLeft === 0 ? 'اليوم' : `خلال ${d.daysLeft} يوم`;
        alerts.push({ level: 'warn', title: `دين يستحق قريباً: ${d.person}`, text: `يستحق ${when}. المتبقي ${formatMoney(d.remaining)}.` });
      }
    } else if (d.daysLeft < 0) {
      alerts.push({ level: 'info', title: `مستحق لك متأخر: ${d.person}`, text: `المتبقي ${formatMoney(d.remaining)}.` });
    }
  }

  // 4) ملاحظات عامة
  if (stats.income === 0 && stats.expense > 0 && budget === 0) {
    alerts.push({ level: 'info', title: 'لا يوجد دخل مسجّل', text: 'أضف دخل الشهر لتظهر نسب الإنفاق بدقة.' });
  }

  if (!alerts.some((a) => a.level === 'danger' || a.level === 'warn')) {
    alerts.push({ level: 'ok', title: 'وضعك المالي مستقر', text: 'مصاريفك ضمن الحدود المحددة.' });
  }

  return alerts.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
}

// ---------- توصيات لإدارة الأموال ----------

export function adviceFor(stats) {
  const tips = [];
  if (stats.income > 0) {
    const savingsRate = (stats.saved / stats.income) * 100;
    if (savingsRate < 10) {
      tips.push(`نسبة ادخارك ${Math.round(savingsRate)}% من الدخل. الهدف المقترح 10% على الأقل.`);
    } else {
      tips.push(`ممتاز، ادخرت ${Math.round(savingsRate)}% من دخلك هذا الشهر.`);
    }
    if (stats.expense > stats.income) {
      tips.push('مصاريفك تجاوزت دخلك هذا الشهر. راجع أكبر البنود أدناه.');
    }
    if (stats.remaining > 0) {
      tips.push(`المتبقي من الدخل ${formatMoney(stats.remaining)}. يمكنك تحويله إلى المدخرات.`);
    }
  }
  const top = stats.categories[0];
  if (top && top.pct >= 35) {
    tips.push(`${top.name} تمثل ${Math.round(top.pct)}% من مصاريفك، وهي أكبر مجال للتوفير.`);
  }
  return tips;
}

// توزيع الدخل: نسبة الصرف والادخار والمتبقي (مجموعها 100%)
export function allocation(stats) {
  if (stats.income <= 0) return null;
  let spentPct = clamp((stats.expense / stats.income) * 100, 0, 100);
  let savedPct = clamp((stats.saved / stats.income) * 100, 0, 100);
  const total = spentPct + savedPct;
  if (total > 100) {
    spentPct = (spentPct / total) * 100;
    savedPct = (savedPct / total) * 100;
  }
  return { spentPct, savedPct, restPct: Math.max(0, 100 - spentPct - savedPct) };
}

// ---------- الاتجاه لعدة أشهر ----------

export function monthlyTrend(txs, endKey, currency, months = 6) {
  const out = [];
  for (let i = months - 1; i >= 0; i--) {
    const key = shiftMonth(endKey, -i);
    const s = monthStats(txs, key, currency);
    out.push({ key, income: s.income, expense: s.expense, saved: s.saved });
  }
  return out;
}

// ---------- المقارنة بين شهرين ----------

// الفرق بين قيمة حالية وقيمة سابقة، ونسبته (null إذا كانت السابقة صفراً)
export function compareValues(current, previous) {
  const diff = current - previous;
  return { current, previous, diff, pct: previous ? (diff / Math.abs(previous)) * 100 : null };
}

// مقارنة مصاريف التصنيفات بين شهرين: أكبر التصنيفات حجماً أولاً
export function compareCategories(txs, key, prevKey, currency, limit = 6) {
  const now = monthStats(txs, key, currency);
  const before = monthStats(txs, prevKey, currency);
  const prevByName = new Map(before.categories.map((c) => [c.name, c.amount]));
  const nowByName = new Map(now.categories.map((c) => [c.name, c.amount]));
  const names = new Set([...nowByName.keys(), ...prevByName.keys()]);

  return [...names]
    .map((name) => ({ name, ...compareValues(nowByName.get(name) || 0, prevByName.get(name) || 0) }))
    .sort((a, b) => (b.current - a.current) || (b.previous - a.previous))
    .slice(0, limit);
}
