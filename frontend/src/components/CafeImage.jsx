import { useState, useEffect } from 'react';
import { Coffee, Croissant, Utensils, GlassWater } from 'lucide-react';

function pickIcon(categoryName = '') {
  const lower = categoryName.toLowerCase();
  if (lower.includes('cold brew')) return GlassWater;
  if (lower.includes('bakery') || lower.includes('dessert')) return Croissant;
  if (lower.includes('breakfast') || lower.includes('bowl') || lower.includes('plate')) return Utensils;
  return Coffee;
}

export default function CafeImage({
  src,
  alt,
  categoryName = '',
  className = '',
  eager = false,
  style,
  imgStyle,
}) {
  const [failed, setFailed] = useState(!src);

  useEffect(() => {
    setFailed(!src);
  }, [src]);

  const Icon = pickIcon(categoryName);

  return (
    <div className={`cafe-img-wrap ${className}`} style={style}>
      {failed ? (
        <div className="cafe-img-fallback" role="img" aria-label={alt}>
          <Icon size={28} strokeWidth={1.6} />
          <span>{alt}</span>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          decoding="async"
          style={imgStyle}
          loading={eager ? 'eager' : 'lazy'}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
