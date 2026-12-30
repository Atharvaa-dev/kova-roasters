import { Star } from 'lucide-react';

export default function RatingStars({
  value = 0,
  size = 14,
  interactive = false,
  onChange,
  showValue = false,
  count,
}) {
  if (interactive) {
    return (
      <div className="stars stars-interactive" role="radiogroup" aria-label="Star rating">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            className={star <= value ? 'filled' : ''}
            onClick={() => onChange?.(star)}
            aria-label={`Rate ${star} out of 5`}
          >
            <Star size={size} fill={star <= value ? 'currentColor' : 'none'} />
          </button>
        ))}
      </div>
    );
  }

  const rounded = Math.round(Number(value));
  return (
    <span className="stars" style={{ fontSize: size - 1 }}>
      <Star size={size} fill={rounded >= 1 ? 'currentColor' : 'none'} />
      {showValue && (
        <strong style={{ marginLeft: 3, color: 'var(--ink)', fontWeight: 600 }}>
          {Number(value) > 0 ? Number(value).toFixed(1) : 'New'}
        </strong>
      )}
      {count !== undefined && count > 0 && (
        <span style={{ color: 'var(--muted-light)', marginLeft: 2 }}>({count})</span>
      )}
    </span>
  );
}
