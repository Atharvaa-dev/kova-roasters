/**
 * Curved arc fly-to-cart feedback animation.
 * - Strictly invoked AFTER the cart API operation resolves true.
 * - Honors prefers-reduced-motion cleanly.
 * - Cleans up temporary DOM node after landing and pulses the live bag button.
 */
export function flyToCart({ imageUrl, sourceEl }) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const target = document.querySelector('[aria-label="Open bag"]');
  if (!target) return;

  const startRect = sourceEl?.getBoundingClientRect?.();
  const endRect = target.getBoundingClientRect();
  if (!endRect || (endRect.width === 0 && endRect.height === 0)) return;

  const startX = startRect ? startRect.left + startRect.width / 2 : window.innerWidth * 0.5;
  const startY = startRect ? startRect.top + startRect.height / 2 : window.innerHeight * 0.5;
  const endX = endRect.left + endRect.width / 2;
  const endY = endRect.top + endRect.height / 2;

  const node = document.createElement('div');
  node.setAttribute('aria-hidden', 'true');
  node.style.cssText = [
    'position:fixed',
    'z-index:9999',
    'width:56px',
    'height:56px',
    'border-radius:14px',
    'overflow:hidden',
    'pointer-events:none',
    `left:${startX - 28}px`,
    `top:${startY - 28}px`,
    'box-shadow:0 10px 24px rgba(24,18,14,0.28)',
    'border:2px solid #c49a6c',
    'background:#18120e',
  ].join(';');

  if (imageUrl) {
    const img = document.createElement('img');
    img.src = imageUrl;
    img.alt = '';
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
    node.appendChild(img);
  }
  document.body.appendChild(node);

  const midX = (startX + endX) / 2;
  const midY = Math.min(startY, endY) - 90;

  if (typeof node.animate === 'function') {
    const anim = node.animate(
      [
        { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
        {
          transform: `translate(${midX - startX}px, ${midY - startY}px) scale(0.72)`,
          opacity: 0.94,
          offset: 0.52,
        },
        {
          transform: `translate(${endX - startX}px, ${endY - startY}px) scale(0.2)`,
          opacity: 0.2,
        },
      ],
      { duration: 620, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
    anim.onfinish = () => {
      node.remove();
      target.animate?.(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }],
        { duration: 240, easing: 'ease-out' }
      );
    };
    anim.oncancel = () => node.remove();
  } else {
    window.setTimeout(() => node.remove(), 200);
  }
}
