import { defaultOptionsFor, offersMilk } from '../data/drinkOptions';
import { OPTION_CATALOG } from '../data/options';
import { formatINR } from '../utils/format';

const NO_MILK = { key: null, label: 'No milk', priceDelta: 0 };

export function MilkChoice({ item, value, onChange }) {
  if (!item.customizable || !offersMilk(item)) return null;
  const choices = defaultOptionsFor(item).milk === null
    ? [NO_MILK, ...OPTION_CATALOG.milks]
    : OPTION_CATALOG.milks;

  return (
    <div className="cust-group">
      <h4>Milk Choice</h4>
      <div className="cust-options" role="group" aria-label="Milk choice">
        {choices.map((opt) => (
          <button
            key={opt.key ?? 'none'}
            type="button"
            aria-pressed={value === opt.key}
            className={`cust-opt ${value === opt.key ? 'selected' : ''}`}
            onClick={() => onChange(opt.key)}
          >
            {opt.label}
            {opt.priceDelta > 0 && <small>+{formatINR(opt.priceDelta)}</small>}
          </button>
        ))}
      </div>
    </div>
  );
}

export function DairyNotice({ item, options }) {
  if (!item?.dietaryTags?.includes('VEGAN')) return null;
  const hasDairy = ['WHOLE', 'TONED'].includes(options.milk) ||
    options.extras?.some((key) => ['WHIPPED_CREAM', 'SEA_SALT_CREAM', 'WITH_ICE_CREAM'].includes(key));
  return hasDairy ? (
    <p className="dairy-notice" role="status">
      This selection contains dairy and is no longer vegan.
    </p>
  ) : null;
}
