// الأنواع المشتركة بين الطبقات: البيانات كما تُقرأ من Firestore بعد تنظيفها

/**
 * income/expense: دخل ومصروف من المحفظة. savings: إيداع في المدخرات أو سحب منها.
 * exchange: تصريف عملة داخل المحفظة (تخرج عملة وتدخل أخرى). adjustment: تسوية رصيد لتطابق المحفظة ما تملكه فعلاً.
 */
export type TxType = 'income' | 'expense' | 'savings' | 'exchange' | 'adjustment';
export type DebtDirection = 'lent' | 'borrowed';
export type DebtRole = 'open' | 'pay';
/** مصدر المال: المحفظة (النقد المتاح) أو المدخرات (المقتنيات بعملاتها) */
export type Pocket = 'cash' | 'savings';
/**
 * اتجاه التحويل من المدخرات أو إليها: إيداع من المحفظة، أو سحب إليها.
 * وفي التسوية: deposit زيادة في الرصيد، withdraw نقص منه.
 */
export type SavingsDirection = 'deposit' | 'withdraw';

/** عملية مالية. الحقول الخاصة بالديون والراتب اختيارية في الاستخدام اليومي */
export interface Transaction {
  id: string;
  type: TxType;
  amount: number;
  currency: string;
  /** سعر الصرف (ل.س لكل دولار) المحفوظ وقت تسجيل العملية بالدولار */
  rate: number | null;
  toAmount: number | null;
  toCurrency: string | null;
  category: string;
  note: string;
  date: Date;
  isDebt: boolean;
  debtId: string | null;
  debtRole: DebtRole | null;
  isSalary: boolean;
  salaryUsd: number | null;
  /** من أين خرج المال: المحفظة افتراضياً، أو المدخرات */
  pocket: Pocket;
  /** للتحويلات فقط: إيداع في المدخرات أو سحب منها */
  direction: SavingsDirection;
  /** مخصص المصروف، مثل «السيارة»، ليُجمع مع عمليات أخرى بالاسم نفسه. null لبقية العمليات */
  item: string | null;
}

export interface Debt {
  id: string;
  direction: DebtDirection;
  person: string;
  amount: number;
  currency: string;
  /** قديم: لم يعد يُكتب للدين، والمعادل بالليرة يُحسب بسعر الإعدادات الحالي */
  rate: number | null;
  dueDate: Date | null;
  note: string;
}

/** إعدادات الراتب وسعر الصرف التقديري والتقسيم، وتُحفظ في settings/plan */
export interface PlanSettings {
  /** الراتب بالدولار (المعلن) */
  salaryUsd: number;
  /** سعر الصرف التقديري فقط، فالسعر الفعلي يُدخل مع كل راتب */
  fxRate: number;
  fxDate: string;
  /** الحد الأدنى للرصيد الذي يُنبَّه عند الاقتراب منه */
  reserve: number;
  /** نسب البنود (٪ من الراتب)، والبنود غير الموجودة تأخذ النسبة الافتراضية */
  pct: Record<string, number> | null;
}
