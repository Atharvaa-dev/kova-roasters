import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';

export default function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  return (
    <div className="toast-stack no-print" aria-live="polite" aria-atomic="true">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon =
            t.type === 'error' ? AlertCircle : t.type === 'info' ? Info : CheckCircle2;
          return (
            <motion.div
              key={t.id}
              className={`toast ${t.type}`}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.96 }}
              transition={{ duration: 0.22 }}
            >
              <Icon size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{t.message}</span>
              <button type="button" onClick={() => dismissToast(t.id)} aria-label="Dismiss">
                <X size={16} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
