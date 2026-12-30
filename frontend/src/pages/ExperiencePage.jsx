import { useSearchParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import BeverageExperience from '../components/three/BeverageExperience';
import { BEVERAGE_CONFIGS } from '../three/beverage/drinkConfigs';
import './ExperiencePage.css';

export default function ExperiencePage() {
  const [params] = useSearchParams();
  const requested = params.get('drink') || 'mocha';
  const initialDrinkKey = BEVERAGE_CONFIGS[requested] ? requested : 'mocha';

  return (
    <main id="main-content" className="container page-shell experience-page">
      <div className="exp-top-row">
        <Link to="/menu" className="breadcrumb" style={{ marginBottom: 0 }}>
          <ArrowLeft size={16} /> Back to Menu
        </Link>
        <Link to="/story#inside-coffee" className="exp-story-link">
          Read the roasting story
        </Link>
      </div>

      <header className="exp-header">
        <div className="eyebrow">Build Your Coffee · 3D Studio</div>
        <h1>Design, brew &amp; order in real time.</h1>
        <p>
          Explore every layer of our signature beverages, customise size, milk, ice, espresso shots,
          and toppings with live server-verified pricing, and watch your cup prepare.
        </p>
      </header>

      <BeverageExperience variant="full" initialDrinkKey={initialDrinkKey} />
    </main>
  );
}
