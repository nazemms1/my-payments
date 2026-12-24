/** هيكل متلألئ بشكل الصفحة الرئيسية: شريط الشهر، ثم البطاقة الرئيسية، ثم بطاقات وشبكة */
export function PageSkeleton() {
  return (
    <div className="grid gap-3.5" role="status" aria-label="جارٍ تحميل البيانات">
      <div className="skeleton h-[58px] rounded-[20px]" />
      <div className="grid gap-3.5 lg:grid-cols-3">
        <div className="skeleton h-[300px] rounded-[28px] lg:col-span-2" />
        <div className="skeleton h-[120px] rounded-[20px] lg:h-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="skeleton h-[104px] rounded-[20px]" />
        <div className="skeleton h-[104px] rounded-[20px]" />
        <div className="skeleton hidden h-[104px] rounded-[20px] lg:block" />
        <div className="skeleton hidden h-[104px] rounded-[20px] lg:block" />
      </div>
      <div className="skeleton h-[180px] rounded-[20px]" />
    </div>
  );
}
