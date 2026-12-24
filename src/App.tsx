import { lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { AppShell } from './components/layout/AppShell';
import { BrandMark, ToastProvider } from './components/ui';
import { LoginPage } from './features/auth/LoginPage';
import { DebtsPage } from './features/debts/DebtsPage';
import { HomePage } from './features/home/HomePage';
import { SettingsPage } from './features/settings/SettingsPage';
import { SheetsProvider } from './features/sheets/SheetsProvider';
import { TransactionsPage } from './features/transactions/TransactionsPage';
import { FinanceProvider } from './finance/FinanceProvider';
import { ReminderProvider } from './reminder/ReminderProvider';

// صفحة الإحصاءات تحمل مكتبة الرسوم البيانية الثقيلة، فتُحمَّل عند فتحها فقط
const StatsPage = lazy(() => import('./features/stats/StatsPage').then((m) => ({ default: m.StatsPage })));
const MoneyPage = lazy(() => import('./features/money/MoneyPage').then((m) => ({ default: m.MoneyPage })));
const ProfilePage = lazy(() => import('./features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })));

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <AuthGate />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

/** بوابة الدخول: شاشة انتظار أثناء معرفة الجلسة، ثم تسجيل الدخول، ثم التطبيق نفسه */
function AuthGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center" role="status" aria-label="جارٍ التحميل">
        <BrandMark className="size-[72px] animate-pulse rounded-3xl" />
      </div>
    );
  }

  if (!user) return <LoginPage />;

  return (
    <FinanceProvider uid={user.uid}>
      <ReminderProvider uid={user.uid}>
        <SheetsProvider>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<HomePage />} />
              <Route path="transactions" element={<TransactionsPage />} />
              <Route path="debts" element={<DebtsPage />} />
              <Route path="stats" element={<StatsPage />} />
              <Route path="money" element={<MoneyPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </SheetsProvider>
      </ReminderProvider>
    </FinanceProvider>
  );
}
