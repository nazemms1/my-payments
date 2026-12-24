import { useState } from 'react';
import { LogOut, RotateCcw, Save } from 'lucide-react';
import { useAuth } from '../../auth/AuthProvider';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button, Card, CardHead, Field, Money, StatusPill, useToast } from '../../components/ui';
import { savePlanSettings } from '../../data/repository';
import { useFinance } from '../../finance/FinanceProvider';
import { dataErrorMessage } from '../../lib/errors';
import { BASE_CURRENCY, DEFAULT_PCT, PLAN_GROUPS, formatMoney } from '../../lib/finance';
import { InstallCard } from '../install/InstallCard';
import { SignOutDialog } from '../profile/SignOutDialog';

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

/** الإعدادات: الحساب، والراتب وسعر الصرف، وتوزيع الراتب على بنود الخطة */
export function SettingsPage() {
  const { uid, view } = useFinance();
  const { user } = useAuth();
  const toast = useToast();
  const current = view.settings;

  const [salaryUsd, setSalaryUsd] = useState(current.salaryUsd ? String(current.salaryUsd) : '');
  const [fxRate, setFxRate] = useState(String(current.fxRate));
  const [fxDate, setFxDate] = useState(current.fxDate);
  const [reserve, setReserve] = useState(current.reserve ? String(current.reserve) : '');
  const [pct, setPct] = useState<PctMap>(() => pctStrings(current.pct));
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);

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
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3.5 lg:grid-cols-2 lg:gap-4">
      <div className="lg:col-span-2">
        <PageHeader title="الإعدادات" hint="الحساب والراتب وتوزيع الخطة" back="/profile" />
      </div>

      <Card>
        <CardHead title="الراتب وسعر الصرف" hint="سعر الصرف هنا تقديري فقط. كل راتب تسجّله يحفظ سعر قبضه الفعلي" />
        <div className="grid grid-cols-2 gap-3">
          <Field label="الراتب بالدولار" htmlFor="set-usd">
            <NumberInput id="set-usd" value={salaryUsd} onChange={setSalaryUsd} />
          </Field>
          <Field label="السعر التقديري" htmlFor="set-rate" hint="ل.س لكل دولار">
            <NumberInput id="set-rate" value={fxRate} onChange={setFxRate} />
          </Field>
          <Field label="تاريخ السعر" htmlFor="set-fxdate">
            <input id="set-fxdate" type="date" value={fxDate} onChange={(event) => setFxDate(event.target.value)} className="field-input" />
          </Field>
          <Field label="حد الاحتياطي (ل.س)" htmlFor="set-reserve" hint="ينبّهك إذا نزل الرصيد دونه">
            <NumberInput id="set-reserve" value={reserve} onChange={setReserve} />
          </Field>
        </div>
        <p className="mt-4 rounded-[14px] bg-black/20 p-3.5 text-[0.88rem] text-ink-2">
          الراتب التقديري:{' '}
          <Money value={salaryEstimate} currency={BASE_CURRENCY} className="align-bottom font-bold text-brand-200" />
          <span className="block text-xs text-subtle">يُستخدم للمتوقع قبل تسجيل الراتب الفعلي فقط.</span>
        </p>
      </Card>

      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-3.5 lg:gap-4">
        <Card>
          <CardHead title="الحساب" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-subtle">مسجّل الدخول بالبريد</p>
              <p dir="ltr" className="truncate text-right font-medium">
                {user?.email}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setLeaving(true)}>
              <LogOut size={16} aria-hidden="true" />
              تسجيل الخروج
            </Button>
          </div>
        </Card>
        <InstallCard />
      </div>

      <Card className="lg:col-span-2">
        <CardHead
          title="توزيع الراتب حسب الاحتياجات"
          hint="كل بند نسبة من الراتب، ومجموع النسب يجب أن يساوي 100%"
          action={
            <Button variant="ghost" size="sm" className="shrink-0" onClick={() => setPct(pctStrings(null))}>
              <RotateCcw size={15} aria-hidden="true" />
              الافتراضي
            </Button>
          }
        />

        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.82rem]" aria-live="polite">
          <StatusPill tone={overflow ? 'over' : underflow ? 'warn' : 'ok'}>المجموع {Math.round(total * 100) / 100}%</StatusPill>
          {overflow ? (
            <span className="text-rose-300">مجموع النسب أكبر من 100%، لن يُحفظ حتى تعدّله.</span>
          ) : underflow ? (
            <span className="text-savings">المجموع أقل من 100%، سيبقى جزء من الراتب غير مخصص.</span>
          ) : (
            <span className="text-brand-200">التوزيع مكتمل.</span>
          )}
        </div>

        <div className="grid gap-3.5 md:grid-cols-3">
          {PLAN_GROUPS.map((group) => (
            <section key={group.key} className="rounded-2xl bg-black/15 p-3.5" aria-label={group.label}>
              <h3 className="font-bold">{group.label}</h3>
              <div className="mt-3 grid gap-3">
                {group.items.map((item) => {
                  const id = `pct-${group.key}-${item.key}`;
                  const amount = (salaryEstimate * (Number(pct[item.key]) || 0)) / 100;
                  return (
                    <div key={item.key} className="grid grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-3">
                      <label htmlFor={id} className="min-w-0">
                        <span className="block truncate text-[0.88rem] text-ink-2">{item.key}</span>
                        <span className="text-xs text-subtle">{formatMoney(Math.round(amount))} ل.س</span>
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
                            const { value } = event.target;
                            setPct((prev) => ({ ...prev, [item.key]: value }));
                          }}
                          className="field-input num pe-8 text-center"
                        />
                        <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-muted">%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <Button block className="mt-4" onClick={() => void save()} loading={busy} disabled={overflow}>
          {busy ? null : <Save size={18} aria-hidden="true" />}
          {busy ? 'جارٍ الحفظ…' : 'حفظ الإعدادات'}
        </Button>
      </Card>

      {leaving ? <SignOutDialog onClose={() => setLeaving(false)} /> : null}
    </div>
  );
}

function NumberInput({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  return (
    <input
      id={id}
      type="number"
      inputMode="decimal"
      step="any"
      min="0"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="field-input num"
    />
  );
}
