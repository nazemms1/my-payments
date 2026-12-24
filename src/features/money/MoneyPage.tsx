import { PageHeader } from '../../components/layout/PageHeader';
import { MoneyOverview } from './MoneyOverview';

/** صفحة «أموالي» */
export function MoneyPage() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3.5 lg:gap-4">
      <PageHeader title="أموالي" hint="ما بيدك الآن، وأين ذهب كل مبلغ، وكل عملة بقيمتها الأصلية" back="/" />
      <MoneyOverview />
    </div>
  );
}
