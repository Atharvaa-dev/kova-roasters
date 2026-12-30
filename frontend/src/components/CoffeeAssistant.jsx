import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Coffee, Snowflake, ArrowRight, Plus } from 'lucide-react';
import { menuApi } from '../api/client';
import { formatINR } from '../utils/format';
import CafeImage from './CafeImage';

const choices = [
  { name: 'temp', label: 'Temperature', options: [['hot', 'Hot', Coffee], ['iced', 'Iced', Snowflake]] },
  { name: 'strength', label: 'Strength', options: [['light', 'Light'], ['medium', 'Balanced'], ['bold', 'Bold']] },
  { name: 'sweetness', label: 'Sweetness', options: [['unsweetened', 'No sugar'], ['balanced', 'Lightly sweet'], ['sweet', 'Sweet']] },
  { name: 'milk', label: 'Milk style', options: [['dairy', 'Dairy'], ['plant', 'Plant-based'], ['black', 'No milk']] },
];

export default function CoffeeAssistant({ onSelectAdd }) {
  const [prefs, setPrefs] = useState({
    sweetness: 'balanced',
    strength: 'medium',
    temp: 'hot',
    milk: 'dairy',
    budget: 360,
  });
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const [failed, setFailed] = useState(false);
  const matches = useRef(null);

  useEffect(() => {
    if (searched && !loading) matches.current?.focus();
  }, [searched, loading]);

  function update(name, value) {
    setPrefs(prev => ({ ...prev, [name]: value }));
    setSearched(false);
  }

  const recommend = async (e) => {
    e.preventDefault();
    setFailed(false);
    setLoading(true);
    setSearched(true);
    try {
      const res = await menuApi.getMenu({ size: 60 });
      const drinks = (res.content || []).filter((m) =>
        ['espresso-classics', 'signature-brews', 'cold-brew', 'pour-overs', 'matcha-teas'].includes(m.categorySlug) &&
        m.available &&
        (prefs.milk !== 'plant' || m.dietaryTags?.includes('VEGAN')) &&
        Number(m.price) <= Number(prefs.budget)
      );
      const scored = drinks.map((d) => {
        let score = d.bestseller ? 2 : 0;
        if (prefs.temp === 'iced' && d.iced) score += 4;
        if (prefs.temp === 'hot' && !d.iced) score += 4;
        if (prefs.milk === 'black' && (d.categorySlug === 'pour-overs' || d.slug === 'double-espresso' || d.slug === 'classic-americano')) score += 5;
        if (prefs.strength === 'bold' && ['espresso-classics', 'cold-brew'].includes(d.categorySlug)) score += 3;
        if (prefs.strength === 'light' && ['pour-overs', 'matcha-teas'].includes(d.categorySlug)) score += 3;
        if (prefs.sweetness === 'sweet' && /mocha|jaggery|biscoff|vietnamese|frappe|vanilla|sweet-cream|strawberry|mango/i.test(d.slug)) score += 4;
        if (prefs.sweetness === 'unsweetened' && /espresso|americano|origami|chemex|citrus|aeropress|french/i.test(d.slug)) score += 4;
        return { item: d, score };
      });
      scored.sort((a, b) => b.score - a.score || b.item.averageRating - a.item.averageRating);
      setResults(scored.slice(0, 3).map((s) => s.item));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="visit-main">
        <header className="visit-intro">
          <div className="eyebrow">Brew Finder</div>
          <h1>Find your perfect cup</h1>
          <p>Pick your preferences for up to three matches from today’s menu.</p>
        </header>
        <form className="finder-form" onSubmit={recommend}>
          {choices.map(({ name, label, options }) => (
            <fieldset key={name} disabled={loading}>
              <legend>{label}</legend>
              <div className="finder-options">
                {options.map(([key, text, Icon]) => (
                  <label key={key}>
                    <input type="radio" name={name} value={key} checked={prefs[name] === key}
                      onChange={() => update(name, key)} />
                    <span>{Icon && <Icon size={17} aria-hidden="true" />}{text}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="finder-budget">
            <div>
              <label htmlFor="brew-budget">Max budget</label>
              <output htmlFor="brew-budget">{formatINR(prefs.budget)}</output>
            </div>
            <input id="brew-budget" type="range" min="200" max="500" step="10"
              value={prefs.budget} aria-valuetext={formatINR(prefs.budget)} disabled={loading}
              onChange={e => update('budget', Number(e.target.value))} />
            <div aria-hidden="true"><span>₹200</span><span>₹500</span></div>
          </div>
          <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
            {loading ? 'Matching…' : 'Recommend drinks'} <ArrowRight size={18} />
          </button>
        </form>
      </div>
      {!searched || loading ? (
        <div className="finder-picture" aria-hidden="true">
          <img src={prefs.temp === 'hot' ? '/images/flat-white.webp' : '/images/sweet-cream-cold-brew.webp'} alt="" />
        </div>
      ) : (
        <section className="finder-results" aria-labelledby="finder-title" ref={matches} tabIndex={-1}>
          <h2 id="finder-title">{failed ? 'Menu unavailable' : results.length ? 'Your matches' : 'No matches yet'}</h2>
          {failed ? (
            <p>We couldn’t load the menu. Please try again.</p>
          ) : results.length === 0 ? (
            <p>Try a higher budget or a different milk preference.</p>
          ) : results.map(item => (
            <article key={item.id} className="finder-match">
              <CafeImage src={item.imageUrl} alt={item.name} categoryName={item.categoryName} />
              <div>
                <h3><Link to={`/menu/${item.slug}`}>{item.name}</Link></h3>
                <p>{item.tastingNotes}</p>
                <div className="finder-order">
                  <strong className="price-num">{formatINR(item.price)}</strong>
                  {onSelectAdd ? (
                    <button type="button" className="btn btn-soft btn-sm" aria-label={`Add ${item.name} to bag`}
                      onClick={() => onSelectAdd(item)}>
                      <Plus size={14} /> Add
                    </button>
                  ) : (
                    <Link to={`/menu/${item.slug}`} className="btn btn-soft btn-sm">View drink</Link>
                  )}
                </div>
              </div>
            </article>
          ))}
        </section>
      )}
    </>
  );
}
