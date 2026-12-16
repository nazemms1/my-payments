import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { AppShell } from './components/layout/AppShell';
import { ToastProvider } from './components/ui';
import { LoginPage } from './features/auth/LoginPage';
import { DebtsPage } from './features/debts/DebtsPage';
import { HomePage } from './features/home/HomePage';
import { SettingsPage } from './features/settings/SettingsPage';
import { SheetsProvider } from './features/sheets/SheetsProvider';
import { TransactionsPage } from './features/transactions/TransactionsPage';
import { FinanceProvider } from './finance/FinanceProvider';

// صفحة الإحصاءات تحمل مكتبة الرسوم البيانية الثقيلة، فتُحمَّل عند فتحها فقط
const StatsPage = lazy(() => import('./features/stats/StatsPage').then((m) => ({ default: m.StatsPage })));
const MoneyPage = lazy(() => import('./features/money/MoneyPage').then((m) => ({ default: m.MoneyPage })));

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

/** شاشة انتظار أثناء معرفة الجلسة أو تحميل صفحة */
function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center text-muted">
      <span className="anim-fade">جارٍ التحميل…</span>
    </div>
  );
}

/** بوابة الدخول: شاشة انتظار أثناء معرفة الجلسة، ثم تسجيل الدخول، ثم التطبيق نفسه */
function AuthGate() {
  const { user, loading } = useAuth();

  if (loading) return <Splash />;

  if (!user) return <LoginPage />;

  return (
    <FinanceProvider uid={user.uid}>
      <SheetsProvider>
        <Suspense fallback={<Splash />}>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<HomePage />} />
              <Route path="transactions" element={<TransactionsPage />} />
              <Route path="debts" element={<DebtsPage />} />
              <Route path="stats" element={<StatsPage />} />
              <Route path="money" element={<MoneyPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </SheetsProvider>
    </FinanceProvider>
  );
}
