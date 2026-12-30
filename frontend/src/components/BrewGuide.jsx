import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { BREW_METHODS } from '../data/brewGuide';

function formatTimer(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function BrewGuide() {
  const [activeKey, setActiveKey] = useState(BREW_METHODS[0].key);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);

  const method = BREW_METHODS.find((m) => m.key === activeKey) || BREW_METHODS[0];

  useEffect(() => {
    setElapsed(0);
    setRunning(false);
  }, [activeKey]);

  useEffect(() => {
    if (!running) return undefined;
    const id = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= method.totalTimeSec) {
          setRunning(false);
          return method.totalTimeSec;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, method.totalTimeSec]);

  const progress = Math.min(1, elapsed / method.totalTimeSec);
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  let activeStepIdx = 0;
  method.steps.forEach((step, idx) => {
    if (elapsed >= step.atSec) activeStepIdx = idx;
  });

  return (
    <div className="brew-guide-card">
      <div className="brew-tabs" role="tablist" aria-label="Manual brew methods">
        {BREW_METHODS.map((m) => (
          <button
            key={m.key}
            type="button"
            role="tab"
            aria-selected={activeKey === m.key}
            className={`brew-tab ${activeKey === m.key ? 'active' : ''}`}
            onClick={() => setActiveKey(m.key)}
          >
            {activeKey === m.key && (
              <motion.span
                layoutId="brew-tab-active"
                className="brew-tab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              />
            )}
            <span>{m.name}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={method.key}
          className="brew-grid"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.24 }}
        >
          <div>
            <div className="eyebrow plain">{method.origin}</div>
            <h3 style={{ fontSize: '2rem', marginTop: 6 }}>{method.name}</h3>
            <p style={{ marginTop: 6 }}>{method.tagline}</p>

            <div className="brew-specs">
              <div className="brew-spec">
                <span>Dose</span>
                <strong>{method.dose}</strong>
              </div>
              <div className="brew-spec">
                <span>Water</span>
                <strong>{method.water}</strong>
              </div>
              <div className="brew-spec">
                <span>Ratio</span>
                <strong>{method.ratio}</strong>
              </div>
              <div className="brew-spec">
                <span>Grind</span>
                <strong>{method.grind}</strong>
              </div>
              <div className="brew-spec">
                <span>Temp</span>
                <strong>{method.temp}</strong>
              </div>
              <div className="brew-spec">
                <span>Target Time</span>
                <strong>{formatTimer(method.totalTimeSec)}</strong>
              </div>
            </div>

            <div className="brew-steps">
              {method.steps.map((step, idx) => (
                <div
                  key={step.label}
                  className={`brew-step ${idx === activeStepIdx && (running || elapsed > 0) ? 'active' : ''}`}
                >
                  <div className="brew-step-time">{formatTimer(step.atSec)}</div>
                  <div>
                    <strong style={{ display: 'block', fontSize: '0.94rem', color: 'var(--ink)' }}>
                      {step.label}
                    </strong>
                    <span style={{ fontSize: '0.86rem', color: 'var(--muted)' }}>
                      {step.instruction}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="brew-timer-box">
            <div className="brew-timer-ring">
              <svg width="196" height="196" aria-hidden="true">
                <circle
                  cx="98"
                  cy="98"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="8"
                />
                <circle
                  cx="98"
                  cy="98"
                  r={radius}
                  fill="none"
                  stroke="#c89d68"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  style={{ transition: 'stroke-dashoffset 0.45s linear' }}
                />
              </svg>
              <div className="brew-timer-readout">
                <strong>{formatTimer(elapsed)}</strong>
                <span>{elapsed >= method.totalTimeSec ? 'Enjoy!' : method.steps[activeStepIdx].label}</span>
              </div>
            </div>

            <p style={{ color: '#d8c8b5', fontSize: '0.88rem', marginBottom: 18, maxWidth: 240 }}>
              Follow the guided pour timer right alongside our baristas.
            </p>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn btn-brass"
                onClick={() => {
                  if (elapsed >= method.totalTimeSec) setElapsed(0);
                  setRunning((r) => !r);
                }}
              >
                {running ? <Pause size={16} /> : <Play size={16} />}
                {running ? 'Pause' : elapsed > 0 && elapsed < method.totalTimeSec ? 'Resume' : 'Start Timer'}
              </button>
              <button
                type="button"
                className="btn btn-soft"
                style={{ background: 'rgba(255,255,255,0.1)', color: '#fffefa', borderColor: 'rgba(255,255,255,0.2)' }}
                onClick={() => {
                  setRunning(false);
                  setElapsed(0);
                }}
                aria-label="Reset brew timer"
              >
                <RotateCcw size={16} />
              </button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
