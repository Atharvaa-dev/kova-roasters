import { motion } from 'framer-motion';
import { Check, Coffee, Clock, PackageCheck, XCircle, Sparkles } from 'lucide-react';
import { ORDER_STATUS_FLOW } from '../data/options';

const STEP_META = {
  PLACED: { label: 'Placed', icon: Clock },
  CONFIRMED: { label: 'Confirmed', icon: Check },
  PREPARING: { label: 'Brewing', icon: Coffee },
  READY: { label: 'Ready', icon: Sparkles },
  COMPLETED: { label: 'Completed', icon: PackageCheck },
};

export function statusBadgeClass(status) {
  switch (status) {
    case 'COMPLETED':
      return 'badge-success';
    case 'READY':
      return 'badge-brass';
    case 'PREPARING':
    case 'CONFIRMED':
      return 'badge-info';
    case 'CANCELLED':
      return 'badge-danger';
    default:
      return 'badge-warning';
  }
}

export default function OrderTracker({ status }) {
  if (status === 'CANCELLED') {
    return (
      <div
        className="error-banner"
        style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '20px 0' }}
      >
        <XCircle size={18} /> This order was cancelled and any reserved stock was returned.
      </div>
    );
  }

  const currentIdx = Math.max(0, ORDER_STATUS_FLOW.indexOf(status));

  return (
    <div className="tracker" aria-label="Order progress">
      {ORDER_STATUS_FLOW.map((step, idx) => {
        const Icon = STEP_META[step].icon;
        const done = idx < currentIdx;
        const current = idx === currentIdx;
        return (
          <motion.div
            key={step}
            className={`tracker-step ${done ? 'done' : ''} ${current ? 'current' : ''}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.06 }}
          >
            <div className={`tracker-dot ${step === 'PREPARING' && current ? 'brewing-pulse' : ''}`}>
              <Icon size={16} />
            </div>
            <span>
              {STEP_META[step].label}
              {step === 'PREPARING' && current ? ' · live' : ''}
            </span>
          </motion.div>
        );
      })}
    </div>
  );
}
