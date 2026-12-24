import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthProvider';
import { ConfirmDialog } from '../../components/ui';

/** تأكيد الخروج من الحساب. نعود إلى الرئيسية أولاً، فتكون هي أول ما يظهر عند الدخول التالي */
export function SignOutDialog({ onClose }: { onClose: () => void }) {
  const { signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <ConfirmDialog
      title="تسجيل الخروج"
      text="هل تريد الخروج من حسابك على هذا الجهاز؟"
      confirmLabel="خروج"
      onConfirm={() => {
        navigate('/');
        void signOut();
      }}
      onCancel={onClose}
    />
  );
}
