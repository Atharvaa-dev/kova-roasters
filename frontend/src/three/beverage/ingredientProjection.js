/**
 * Pure 2D projection collision resolver for 3D beverage callout labels.
 * Fixes the V4 bug where raw[i - 1].labelY was read before raw[0].labelY was initialized,
 * adds a backward push pass when labels crowd the bottom boundary, and supplies exact
 * anchor + elbow SVG leader-line coordinates.
 */
export function resolveLabelCollisions(
  items,
  containerWidth,
  containerHeight,
  { minGap = 40, padTop = 30, padBottom = 36, labelGutterRight = 18 } = {}
) {
  if (!Array.isArray(items) || items.length === 0) return [];

  const safeW = Math.max(180, Number(containerWidth) || 500);
  const safeH = Math.max(160, Number(containerHeight) || 440);
  const maxY = Math.max(padTop, safeH - padBottom);
  const availableSpan = Math.max(0, maxY - padTop);
  const compact = items.length > 1 && (items.length - 1) * minGap > availableSpan;
  const gap = compact ? Math.max(28, availableSpan / Math.max(1, items.length - 1)) : minGap;

  // Sort top-to-bottom by real projected anchorY without mutating input objects
  const sorted = items
    .map((item) => ({
      ...item,
      anchorX: Math.max(16, Math.min(safeW - 140, Number(item.anchorX) || safeW * 0.52)),
      anchorY: Math.max(padTop, Math.min(maxY, Number(item.anchorY) || safeH * 0.5)),
      labelY: Number(item.anchorY) || safeH * 0.5,
    }))
    .sort((a, b) => a.anchorY - b.anchorY);

  // 1. Initialize the FIRST label BEFORE running forward de-overlap pass
  sorted[0].labelY = Math.max(padTop, Math.min(maxY, sorted[0].anchorY));

  // 2. Forward pass — prevent overlapping downwards
  for (let i = 1; i < sorted.length; i += 1) {
    sorted[i].labelY = Math.max(sorted[i].anchorY, sorted[i - 1].labelY + gap);
  }

  // 3. Backward pass — pull overflowing stack back inside bottom boundary
  const lastIdx = sorted.length - 1;
  if (sorted[lastIdx].labelY > maxY) {
    sorted[lastIdx].labelY = maxY;
    for (let i = lastIdx - 1; i >= 0; i -= 1) {
      if (sorted[i].labelY > sorted[i + 1].labelY - gap) {
        sorted[i].labelY = sorted[i + 1].labelY - gap;
      }
    }
  }

  // 4. Final top clamp + compute elbow connector coordinates for real SVG leader lines
  const labelBoxEdgeX = safeW - Math.min(182, safeW * 0.34) - labelGutterRight;
  for (let i = 0; i < sorted.length; i += 1) {
    const clampedY = Math.max(padTop, Math.min(maxY, sorted[i].labelY));
    sorted[i].labelY = clampedY;
    const anchorX = sorted[i].anchorX;
    const targetX = Math.max(anchorX + 26, labelBoxEdgeX);
    const elbowX = anchorX + (targetX - anchorX) * 0.48;
    sorted[i].labelX = targetX;
    sorted[i].elbowX = elbowX;
    sorted[i].compact = compact;
  }

  return sorted;
}
