import { useState, useId } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Minus } from 'lucide-react';

const FAQS = [
  {
    q: 'Are your coffee beans sourced from Indian estates?',
    a: 'Yes. Every coffee on our bar is roasted in small batches from single-origin Indian lots across Chikmagalur, Coorg, Ratnagiri Estate, and Baba Budangiri.',
  },
  {
    q: 'Can I customize my milk, strength, and sweetness?',
    a: 'Yes. Every espresso drink and pour-over lets you choose size, milk preference (whole, toned, oat, almond, or soy), sweetness, and optional add-ons with live pricing calculated on the server.',
  },
  {
    q: 'How do table reservations work?',
    a: 'Our reservation calendar reflects live seating availability for each time slot across window seats, the espresso bar, quiet booths, and our outdoor courtyard.',
  },
  {
    q: 'How are payments handled on this site?',
    a: 'In demo mode, checkout uses clearly labelled simulated payments so you can explore the full flow without any charge. Live Razorpay checkout activates automatically when server credentials are configured.',
  },
  {
    q: 'How do Kova Reserve rewards work?',
    a: 'You earn 1 Bean for every ₹10 on completed orders. As your total grows, you move through Bronze Bean, Silver Roast, Gold Espresso, and Platinum Barista tiers with redeemable vouchers.',
  },
];

export default function FaqAccordion() {
  const [openIdx, setOpenIdx] = useState(0);
  const uid = useId();

  return (
    <div className="editorial-faq-list">
      {FAQS.map((item, idx) => {
        const open = openIdx === idx;
        const panelId = `${uid}-faq-panel-${idx}`;
        const triggerId = `${uid}-faq-btn-${idx}`;
        return (
          <div key={item.q} className={`editorial-faq-item ${open ? 'open' : ''}`}>
            <button
              id={triggerId}
              type="button"
              className="editorial-faq-trigger"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpenIdx(open ? -1 : idx)}
            >
              <span>{item.q}</span>
              <span className="editorial-faq-icon" aria-hidden="true">
                {open ? <Minus size={18} /> : <Plus size={18} />}
              </span>
            </button>
            <AnimatePresence initial={false}>
              {open && (
                <motion.div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  style={{ overflow: 'hidden' }}
                >
                  <p className="editorial-faq-answer">{item.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
