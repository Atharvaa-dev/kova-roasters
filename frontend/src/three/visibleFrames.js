// Stop scheduling frames entirely while the canvas is offscreen or the tab is hidden.
export function visibleFrames(container, draw, { reduced = false, fps = 60 } = {}) {
  let visible = typeof IntersectionObserver === 'undefined';
  let frame = null;
  let lastDraw = -Infinity;
  let disposed = false;

  function request() {
    if (!disposed && visible && !document.hidden && frame === null) {
      frame = requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    frame = null;
    if (disposed || !visible || document.hidden) return;
    const interval = 1000 / (typeof fps === 'function' ? fps() : fps);
    if (reduced || now - lastDraw >= interval - 0.8) {
      lastDraw = now;
      draw(now);
    }
    if (!reduced) request();
  }

  function cancel() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
  }

  function sync() {
    if (!visible || document.hidden) cancel();
    else request();
  }

  const observer = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver((entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        sync();
      })
    : null;
  observer?.observe(container);
  document.addEventListener('visibilitychange', sync);
  request();
  return {
    request,
    dispose() {
      disposed = true;
      cancel();
      observer?.disconnect();
      document.removeEventListener('visibilitychange', sync);
    },
  };
}
