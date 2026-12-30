import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const CHAPTERS = [
  {
    num: '01',
    title: 'The Origin',
    copy: 'Shade-grown Arabica cherries nurtured in the misty hills of Chikmagalur, Coorg, and Ratnagiri Estate.',
    image: '/images/story-plantation.webp',
    alt: 'Shade-grown coffee plantation in southern India',
  },
  {
    num: '02',
    title: 'The Roast',
    copy: 'Green coffee beans roasted in small batches each week to bring out sweetness, cocoa depth, and gentle aromatics.',
    image: '/images/story-roasting.webp',
    alt: 'Freshly roasted specialty coffee beans',
  },
  {
    num: '03',
    title: 'The Extraction',
    copy: 'Freshly ground coffee pulled steadily at nine bars into pre-warmed ceramic cups with golden crema.',
    image: '/images/espresso-double.webp',
    alt: 'Rich double espresso extraction',
  },
  {
    num: '04',
    title: 'The Craft',
    copy: 'Velvety steamed milk poured with care into delicate latte art as soft steam rises from the cup.',
    image: '/images/flat-white.webp',
    alt: 'Silky flat white with latte art rosette',
  },
  {
    num: '05',
    title: 'The Experience',
    copy: 'A warm, balanced cup enjoyed at your own pace alongside fresh bakes and unhurried conversation.',
    image: '/images/sea-salt-mocha.webp',
    alt: 'Completed Sea Salt Mocha served at Kova Roasters',
  },
];

export default function CoffeeStoryScroll({ embedded = false }) {
  const wrapRef = useRef(null);
  const progressRef = useRef(null);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !wrapRef.current) return undefined;

    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray('.btc-step');
      items.forEach((el, i) => {
        ScrollTrigger.create({
          trigger: el,
          start: 'top 62%',
          end: 'bottom 38%',
          onEnter: () => setActiveIdx(i),
          onEnterBack: () => setActiveIdx(i),
        });
      });

      if (progressRef.current) {
        gsap.fromTo(
          progressRef.current,
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: wrapRef.current,
              start: 'top 65%',
              end: 'bottom 55%',
              scrub: true,
            },
          }
        );
      }
    }, wrapRef);

    return () => ctx.revert();
  }, []);

  const active = CHAPTERS[activeIdx];

  return (
    <div className={`btc-wrap ${embedded ? '' : 'btc-standalone'}`} ref={wrapRef}>
      <div className="btc-layout">
        {/* Left: Vertical Editorial Timeline (zero boxes!) */}
        <div className="btc-timeline">
          <div className="btc-rail" aria-hidden="true">
            <div className="btc-rail-fill" ref={progressRef} />
          </div>

          <ol className="btc-list">
            {CHAPTERS.map((ch, idx) => {
              const isActive = activeIdx === idx;
              return (
                <li key={ch.num} className={`btc-step ${isActive ? 'active' : ''}`}>
                  {/* Mobile inline image right above chapter text */}
                  <div className="btc-mobile-media">
                    <img src={ch.image} alt={ch.alt} loading="lazy" />
                  </div>

                  <button
                    type="button"
                    className="btc-step-btn"
                    aria-current={isActive ? 'step' : undefined}
                    onClick={() => setActiveIdx(idx)}
                  >
                    <span className="btc-dot" aria-hidden="true" />
                    <span className="btc-num num">{ch.num}</span>
                    <div className="btc-copy">
                      <h3>{ch.title}</h3>
                      <p>{ch.copy}</p>
                    </div>
                  </button>

                  {idx === CHAPTERS.length - 1 && (
                    <div className="btc-final-cta">
                      <Link to="/menu/sea-salt-mocha" className="btn btn-primary btn-sm">
                        Taste Our Sea Salt Mocha <ArrowRight size={14} />
                      </Link>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        {/* Right: Sticky Synchronized Editorial Photography (desktop) */}
        <div className="btc-sticky-col" aria-live="polite">
          <div className="btc-frame">
            <AnimatePresence mode="wait">
              <motion.img
                key={active.num}
                src={active.image}
                alt={active.alt}
                className="btc-img"
                initial={{ opacity: 0, scale: 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.99 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              />
            </AnimatePresence>
            <div className="btc-frame-caption">
              <span className="num">Chapter {active.num} of 05</span>
              <strong>{active.title}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
