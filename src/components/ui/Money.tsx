import { useEffect, useRef, useState } from 'react';
import { formatMoney, moneyWidthEm } from '../../lib/format';
import { COUNT_UP_MS, countUpValue } from '../../lib/motion';
import { cx } from '../../lib/cx';

interface MoneyProps {
  value: number;
  currency?: string;
  className?: string;
  /** إظهار علامة + للقيم الموجبة */
  signed?: boolean;
}

/** مبلغ بالأرقام اللاتينية، ويليه رمز العملة بخط أصغر */
export function Money({ value, currency, className, signed = false }: MoneyProps) {
  return (
    <span className={cx('money num', className)} dir="ltr">
      {signed && value > 0 ? '+' : ''}
      {formatMoney(value)}
      {currency ? <small>{currency}</small> : null}
    </span>
  );
}

/** مبلغ بارز بحجم size، يصغر خطه بقدر الحاجة ليظهر كاملاً في عرض مكانه. countUp: يعدّ تصاعدياً عند ظهوره */
export function FitMoney({ size, countUp = false, ...money }: MoneyProps & { size: string; countUp?: boolean }) {
  const share = 100 / moneyWidthEm(money.value, money.currency, money.signed);
  return (
    <span className="block [container-type:inline-size]">
      <span className="block" style={{ fontSize: `min(${size}, ${share.toFixed(2)}cqi)` }}>
        {countUp ? <CountUpMoney {...money} /> : <Money {...money} />}
      </span>
    </span>
  );
}

/** يعدّ من الصفر عند ظهوره، ثم ينتقل بنعومة إلى كل قيمة جديدة. القارئ الصوتي يسمع القيمة النهائية فقط */
function CountUpMoney({ value, ...rest }: MoneyProps) {
  const shown = useCountUp(value);
  return (
    <>
      <span aria-hidden="true">
        <Money value={shown} {...rest} />
      </span>
      <span className="sr-only">
        <Money value={value} {...rest} />
      </span>
    </>
  );
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function useCountUp(target: number): number {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? target : 0));
  const latest = useRef(shown);

  useEffect(() => {
    const from = latest.current;
    if (from === target) return;
    const duration = prefersReducedMotion() ? 0 : COUNT_UP_MS;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const progress = duration > 0 ? (now - start) / duration : 1;
      latest.current = countUpValue(from, target, progress);
      setShown(latest.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return shown;
}
