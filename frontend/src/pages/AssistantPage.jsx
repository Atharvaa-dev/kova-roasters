import './VisitPages.css';
import CoffeeAssistant from '../components/CoffeeAssistant';
import { useCart } from '../context/CartContext';

export default function AssistantPage() {
  const { addItem } = useCart();
  return (
    <main className="container page-shell visit-layout finder-page" id="main-content">
      <CoffeeAssistant
        onSelectAdd={(item) => addItem({ item, quantity: 1, selectedOptions: {} })}
      />
    </main>
  );
}
