import { ChartColumn, Handshake, House, ReceiptText, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

/** صفحات التطبيق الأساسية، بترتيب تطبيق الموبايل نفسه */
export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'الرئيسية', icon: House, end: true },
  { to: '/transactions', label: 'العمليات', icon: ReceiptText },
  { to: '/stats', label: 'الإحصاءات', icon: ChartColumn },
  { to: '/debts', label: 'الديون', icon: Handshake },
];
