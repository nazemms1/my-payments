import { CheckCircle2, Download, Share2 } from 'lucide-react';
import { Button, Card, CardHead } from '../../components/ui';
import { useInstallPrompt } from './useInstallPrompt';

/** بطاقة دائمة في الإعدادات لتثبيت التطبيق على الجوال، لا تختفي حتى لو أُغلق شريط الاقتراح */
export function InstallCard() {
  const { installed, canInstall, install, isIos } = useInstallPrompt();

  return (
    <Card>
      <CardHead title="تطبيق الجوال" hint="ثبّت مصاريفي على شاشة جوالك ليفتح كتطبيق كامل الشاشة" />

      {installed ? (
        <p className="flex items-center gap-2 text-sm text-brand-200">
          <CheckCircle2 size={18} aria-hidden="true" />
          التطبيق مثبّت على جهازك، ويُفتح من شاشته الرئيسية.
        </p>
      ) : canInstall ? (
        <div className="grid gap-3">
          <p className="text-sm text-ink-2">يُنزَّل بنقرة واحدة، ولا يحتاج متجر تطبيقات.</p>
          <Button block onClick={() => void install()}>
            <Download size={16} aria-hidden="true" />
            تنزيل التطبيق
          </Button>
        </div>
      ) : isIos ? (
        <ol className="grid list-decimal gap-2 ps-5 text-sm text-ink-2">
          <li>افتح الموقع في Safari، فالتثبيت على iPhone لا يعمل من متصفح آخر.</li>
          <li>
            اضغط زر المشاركة <Share2 size={14} className="inline align-text-bottom" aria-hidden="true" />
          </li>
          <li>اختر «إضافة إلى الشاشة الرئيسية».</li>
        </ol>
      ) : (
        <ol className="grid list-decimal gap-2 ps-5 text-sm text-ink-2">
          <li>افتح قائمة المتصفح (النقاط الثلاث في الأعلى).</li>
          <li>اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</li>
        </ol>
      )}
    </Card>
  );
}
