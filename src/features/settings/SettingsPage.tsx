import { useState } from 'react';
import { LogOut, RotateCcw, Save } from 'lucide-react';
import { useAuth } from '../../auth/AuthProvider';
import { Button, Card, CardHead, Field, Money, useToast } from '../../components/ui';
import { cx } from '../../lib/cx';
import { savePlanSettings } from '../../data/repository';
import { useFinance } from '../../finance/FinanceProvider';
import { dataErrorMessage } from '../../lib/errors';
import { BASE_CURRENCY, DEFAULT_PCT, PLAN_GROUPS } from '../../lib/finance';
import { InstallCard } from '../install/InstallCard';

type PctMap = Record<string, string>;

/** نسب البنود كنصوص للحقول، مع الافتراضي لأي بند غير محفوظ */
function pctStrings(map: Record<string, number> | null): PctMap {
  const out: PctMap = {};
  for (const group of PLAN_GROUPS) {
    for (const item of group.items) {
      out[item.key] = String(map?.[item.key] ?? DEFAULT_PCT[item.key] ?? 0);
    }
  }
  return out;
}

export function SettingsPage() {
  const { uid, view } = useFinance();
  const { user, signOut } = useAuth();
  const toast = useToast();
  const current = view.settings;

  const [salaryUsd, setSalaryUsd] = useState(current.salaryUsd ? String(current.salaryUsd) : '');
  const [fxRate, setFxRate] = useState(String(current.fxRate));
  const [fxDate, setFxDate] = useState(current.fxDate);
  const [reserve, setReserve] = useState(current.reserve ? String(current.reserve) : '');
  const [pct, setPct] = useState<PctMap>(() => pctStrings(current.pct));
  const [busy, setBusy] = useState(false);

  const total = Object.values(pct).reduce((sum, value) => sum + (Number(value) || 0), 0);
  const overflow = total > 100 + 1e-9;
  const underflow = !overflow && Math.abs(total - 100) > 1e-9;
  const salaryEstimate = (Number(salaryUsd) || 0) * (Number(fxRate) || 0);

  async function save() {
    const rate = Number(fxRate);
    if (!(rate > 0)) {
      toast('أدخل سعر الصرف التقديري', 'error');
      return;
    }
    if (overflow) {
      toast('مجموع النسب أكبر من 100%', 'error');
      return;
    }

    const map: Record<string, number> = {};
    for (const group of PLAN_GROUPS) {
      for (const item of group.items) {
        map[item.key] = Math.max(0, Number(pct[item.key]) || 0);
      }
    }

    setBusy(true);
    try {
      await savePlanSettings(uid, {
        salaryUsd: Math.max(0, Number(salaryUsd) || 0),
        fxRate: rate,
        fxDate,
        reserve: Math.max(0, Number(reserve) || 0),
        pct: map,
      });
      toast('تم حفظ الإعدادات ✓');
    } catch (err) {
      toast(dataErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <header className="lg:col-span-2">
        <h1 className="text-2xl font-bold">الإعدادات</h1>
        <p className="text-sm text-subtle">الحساب والراتب وتوزيع الخطة</p>
      </header>

      <Card>
        <CardHead title="الحساب" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-subtle">مسجّل الدخول بالبريد</p>
            <p dir="ltr" className="truncate text-start font-medium">
              {user?.email}
            </p>
          </div>
          <Button variant="ghost" onClick={() => void signOut()}>
            <LogOut size={16} aria-hidden="true" />
            تسجيل الخروج
          </Button>
        </div>
      </Card>

      <InstallCard />

      <Card>
        <CardHead
          title="الراتب وسعر الصرف"
          hint="سعر الصرف هنا تقديري فقط. كل راتب تسجّله يحفظ سعر قبضه الفعلي"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="الراتب بالدولار" htmlFor="set-usd">
            <input
              id="set-usd"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={salaryUsd}
              onChange={(event) => setSalaryUsd(event.target.value)}
              className="field-input num"
            />
          </Field>
          <Field label="سعر الصرف التقديري (ل.س لكل دولار)" htmlFor="set-rate">
            <input
              id="set-rate"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={fxRate}
              onChange={(event) => setFxRate(event.target.value)}
              className="field-input num"
            />
          </Field>
          <Field label="تاريخ السعر التقديري" htmlFor="set-fxdate">
            <input id="set-fxdate" type="date" value={fxDate} onChange={(event) => setFxDate(event.target.value)} className="field-input" />
          </Field>
          <Field label="الحد الأدنى للاحتياطي (ل.س)" htmlFor="set-reserve" hint="ينبّهك إذا نزل الرصيد دونه">
            <input
              id="set-reserve"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={reserve}
              onChange={(event) => setReserve(event.target.value)}
              className="field-input num"
            />
          </Field>
        </div>
        <p className="mt-4 rounded-2xl bg-black/20 p-3.5 text-sm text-ink-2">
          الراتب التقديري: <Money value={salaryEstimate} currency={BASE_CURRENCY} className="font-semibold text-brand-200" />
          <span className="block text-xs text-subtle">يُستخدم للمتوقع قبل تسجيل الراتب الفعلي فقط.</span>
        </p>
      </Card>

      <Card className="lg:col-span-2">
        <CardHead
          title="توزيع الراتب حسب الاحتياجات"
          hint="كل بند نسبة من الراتب، ومجموع النسب يجب أن يساوي 100%"
          action={
            <Button variant="ghost" size="sm" onClick={() => setPct(pctStrings(null))}>
              <RotateCcw size={15} aria-hidden="true" />
              الافتراضي
            </Button>
          }
        />

        <div className="mb-5 flex flex-wrap items-center gap-3 text-sm">
          <span
            className={cx(
              'num rounded-full px-3 py-1 font-semibold ring-1',
              overflow
                ? 'bg-over/15 text-rose-200 ring-over/30'
                : underflow
                  ? 'bg-savings/15 text-savings ring-savings/30'
                  : 'bg-brand-400/15 text-brand-200 ring-brand-400/30',
            )}
          >
            المجموع {Math.round(total * 100) / 100}%
          </span>
          {overflow ? (
            <span className="text-rose-300">مجموع النسب أكبر من 100%، لن يُحفظ حتى تعدّله.</span>
          ) : underflow ? (
            <span className="text-savings">المجموع أقل من 100%، سيبقى جزء من الراتب غير مخصص.</span>
          ) : (
            <span className="text-brand-200">التوزيع مكتمل.</span>
          )}
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {PLAN_GROUPS.map((group) => (
            <fieldset key={group.key} className="grid content-start gap-3 rounded-2xl bg-black/15 p-4">
              <legend className="px-1 text-sm font-bold">{group.label}</legend>
              {group.items.map((item) => {
                const id = `pct-${group.key}-${item.key}`;
                const amount = (salaryEstimate * (Number(pct[item.key]) || 0)) / 100;
                return (
                  <div key={item.key} className="grid grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-3">
                    <label htmlFor={id} className="min-w-0">
                      <span className="block truncate text-sm text-ink-2">{item.key}</span>
                      <span className="num text-xs text-subtle">{Math.round(amount).toLocaleString('en-US')} ل.س</span>
                    </label>
                    <div className="relative">
                      <input
                        id={id}
                        type="number"
                        inputMode="decimal"
                        min="0"
                        max="100"
                        step="0.5"
                        value={pct[item.key]}
                        onChange={(event) => {
                          const value = event.target.value;
                          setPct((prev) => ({ ...prev, [item.key]: value }));
                        }}
                        className="field-input num h-10 pe-8 text-center"
                      />
                      <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-sm text-muted">%</span>
                    </div>
                  </div>
                );
              })}
            </fieldset>
          ))}
        </div>
      </Card>

      <div className="lg:col-span-2">
        <Button block onClick={() => void save()} disabled={busy || overflow}>
          <Save size={16} aria-hidden="true" />
          {busy ? 'جارٍ الحفظ…' : 'حفظ الإعدادات'}
        </Button>
      </div>
    </div>
  );
}
