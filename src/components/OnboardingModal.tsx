import { motion } from 'framer-motion';
import { supabase } from '../lib/supabase';

type OnboardingModalProps = {
  onClose: () => void;
  user_id: string;
};

export function OnboardingModal({ onClose, user_id }: OnboardingModalProps) {
  const handleClose = async () => {
    // Отмечаем в базе, что пользователь видел онбординг
    await supabase.from('profiles').update({ has_seen_onboarding: true }).eq('id', user_id);
    onClose();
  };

  return (
    <motion.div
      className="modal-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="modal-card"
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 20, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      >
        <div style={{ textAlign: 'center' }}>
          <div className="auth-logo-icon" style={{ margin: '0 auto 20px' }}>
            🚀
          </div>
          <h2 style={{ fontSize: '24px', marginBottom: '12px' }}>Добро пожаловать в RIFT!</h2>
          <p
            className="subtitle"
            style={{ marginBottom: '28px', maxWidth: '350px', margin: '0 auto 28px' }}
          >
            Это ваша персональная студия для создания ИИ-агентов. Просто опишите идею, и мы создадим
            для вас уникального помощника.
          </p>
          <motion.button
            onClick={handleClose}
            whileHover={{ scale: 1.03, y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 400, damping: 17 }}
          >
            Начать творить!
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}
