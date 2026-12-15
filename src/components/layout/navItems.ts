import { BarChart3, HandCoins, House, List, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

/** صفحات التطبيق الأساسية، بالترتيب الذي تظهر به في الشريط السفلي والجانبي */
export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'الرئيسية', icon: House, end: true },
  { to: '/transactions', label: 'العمليات', icon: List },
  { to: '/stats', label: 'الإحصاءات', icon: BarChart3 },
  { to: '/debts', label: 'الديون', icon: HandCoins },
];
