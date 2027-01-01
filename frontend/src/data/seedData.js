import { defaultOptionsFor } from './drinkOptions';
import { summarizeOptions } from '../utils/pricing';

function daysAgoIso(days, hour = 10, min = 15) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, min, 0, 0);
  return d.toISOString();
}

function daysFromNowDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function createMenuSeed() {
  const categories = [
    { id: 1, name: 'Espresso & Classics', slug: 'espresso-classics', description: 'Balanced house-blend shots and velvety microfoam.', displayOrder: 1 },
    { id: 2, name: 'Signature Brews', slug: 'signature-brews', description: 'House-crafted originals inspired by coastal Mumbai.', displayOrder: 2 },
    { id: 3, name: 'Cold Brew Bar', slug: 'cold-brew', description: '18-hour slow-steeped infusions with bright botanical twists.', displayOrder: 3 },
    { id: 4, name: 'Manual Pour-Overs', slug: 'pour-overs', description: 'Single-origin Indian estates brewed precisely to order.', displayOrder: 4 },
    { id: 5, name: 'All-Day Breakfast & Toasts', slug: 'breakfast-toasts', description: 'Warm sourdough plates and spiced morning comforts.', displayOrder: 5 },
    { id: 6, name: 'Grain Bowls & Plates', slug: 'bowls-plates', description: 'Wholesome, bold bowls built for long café afternoons.', displayOrder: 6 },
    { id: 7, name: 'Bakery & Desserts', slug: 'bakery-desserts', description: 'Small-batch bakes made to pair with espresso.', displayOrder: 7 },
    { id: 8, name: 'Matcha, Teas & Smoothies', slug: 'matcha-teas', description: 'Ceremonial Uji matcha, house chai, herbal infusions, and fruit blends.', displayOrder: 8 },
  ];

  const menuItems = [
    // Espresso & Classics (5)
    {
      id: 1, categoryId: 1, name: 'Double Espresso', slug: 'double-espresso',
      description: 'Two syrupy shots pulled from our medium-roast Chikmagalur and Baba Budangiri blend.',
      tastingNotes: 'Dark cocoa, toasted hazelnut, fig', origin: 'Chikmagalur & Coorg',
      price: 190, imageUrl: '/images/espresso-double.webp',
      dietaryTags: ['VEGAN'], iced: false, caffeineFree: false, bestseller: false,
      available: true, stockQuantity: 80, customizable: true, customizationType: 'COFFEE',
    },
    {
      id: 2, categoryId: 1, name: 'Silky Flat White', slug: 'silky-flat-white',
      description: 'A double ristretto folded under glossy, finely steamed milk for natural sweetness.',
      tastingNotes: 'Caramel, sweet cream, almond', origin: 'Kova House Blend',
      price: 250, imageUrl: '/images/flat-white.webp',
      dietaryTags: ['VEG'], iced: false, caffeineFree: false, bestseller: true,
      available: true, stockQuantity: 60, customizable: true, customizationType: 'COFFEE',
    },
    {
      id: 3, categoryId: 1, name: 'Cortado', slug: 'cortado',
      description: 'Equal parts rich espresso and warm velvety milk served short in fluted glass.',
      tastingNotes: 'Roasted walnut, milk chocolate', origin: 'Kova House Blend',
      price: 230, imageUrl: '/images/cortado.webp',
      dietaryTags: ['VEG'], iced: false, caffeineFree: false, bestseller: false,
      available: true, stockQuantity: 55, customizable: true, customizationType: 'COFFEE',
    },
    {
      id: 4, categoryId: 1, name: 'Cappuccino', slug: 'cappuccino',
      description: 'Classic balanced thirds of espresso, steamed milk, and airy microfoam.',
      tastingNotes: 'Toffee, biscotti, bright finish', origin: 'Kova House Blend',
      price: 240, imageUrl: '/images/cappuccino.webp',
      dietaryTags: ['VEG'], iced: false, caffeineFree: false, bestseller: false,
      available: true, stockQuantity: 70, customizable: true, customizationType: 'COFFEE',
    },
    {
      id: 5, categoryId: 1, name: 'Classic Americano', slug: 'classic-americano',
      description: 'Clean double espresso lengthened with filtered water over hot steam or crisp ice.',
      tastingNotes: 'Brown sugar, gentle citrus', origin: 'Chikmagalur Washed',
      price: 200, imageUrl: '/images/americano.webp',
      dietaryTags: ['VEGAN'], iced: true, caffeineFree: false, bestseller: false,
      available: true, stockQuantity: 90, customizable: true, customizationType: 'COFFEE',
    },
    // Signature Brews (4)
    {
      id: 6, categoryId: 2, name: 'Sea Salt Mocha', slug: 'sea-salt-mocha',
      description: 'Single-origin dark chocolate melted with double espresso, silky milk, and flaky sea salt.',
      tastingNotes: '70% cacao, sea salt, caramel', origin: 'Idukki Cacao & Coorg',
      price: 290, imageUrl: '/images/sea-salt-mocha.webp',
      dietaryTags: ['VEG'], iced: false, caffeineFree: false, bestseller: true,
      available: true, stockQuantity: 45, customizable: true, customizationType: 'COFFEE',
    },
    {
      id: 7, categoryId: 2, name: 'Spiced Jaggery Latte', slug: 'spiced-jaggery-latte',
      description: 'Warm espresso swirled with organic palm jaggery, freshly crushed green cardamom, and cinnamon.',
      tastingNotes: 'Palm jaggery, cardamom, clove', origin: 'Kolhapur & Chikmagalur',
      price: 280, imageUrl: '/images/jaggery-latte.webp',
      dietaryTags: ['VEG'], iced: false, caffeineFree: false, bestseller: true,
      available: true, stockQuantity: 40, customizable: true, customizationType: 'COFFEE',
    },
    {
      id: 8, categoryId: 2, name: 'Cardamom Vanilla Latte', slug: 'cardamom-vanilla-latte',
      description: 'House-steeped Madagascar vanilla syrup lifted with aromatic Malabar cardamom pods.',
      tastingNotes: 'Sweet vanilla, botanical spice', origin: 'Kova House Blend',
      price: 270, imageUrl: '/images/cardamom-latte.webp',
      dietaryTags: ['VEG'], iced: true, caffeineFree: false, bestseller: false,
      available: true, stockQuantity: 38, customizable: true, customizationType: 'COFFEE',
    },
    {
      id: 9, categoryId: 2, name: 'Java Chip Frappe', slug: 'java-chip-frappe',
      description: 'Blended cold espresso, dark chocolate shards, silky cream, and a crisp cocoa dusting.',
      tastingNotes: 'Fudge, crisp chocolate, bold coffee', origin: 'Kova House Blend',
      price: 310, imageUrl: '/images/java-chip-frappe.webp',
      dietaryTags: ['VEG'], iced: true, caffeineFree: false, bestseller: false,
      available: true, stockQuantity: 30, customizable: true, customizationType: 'COFFEE',
    },
    // Cold Brew Bar (4)
    {
      id: 10, categoryId: 3, name: 'Citrus Cold Brew', slug: 'citrus-cold-brew',
      description: '18-hour cold-steeped Ratnagiri roast brightened with cold-pressed orange peel and tonic mist.',
      tastingNotes: 'Seville orange, crisp cacao, zest', origin: 'Ratnagiri Estate',
      price: 260, imageUrl: '/images/citrus-cold-brew.webp',
      dietaryTags: ['VEGAN'], iced: true, caffeineFree: false, bestseller: true,
      available: true, stockQuantity: 35, customizable: true, customizationType: 'COFFEE',
    },
    {
      id: 11, categoryId: 3, name: 'Elderflower Tonic Cold Brew', slug: 'elderflower-tonic-cold-brew',
      description: 'Floral elderflower tonic layered beneath a slow float of single-origin cold brew.',
      tastingNotes: 'Elderflower, pear, sparkling finish', origin: 'Chikmagalur Natural',
      price: 290, imageUrl: '/images/elderflower-cold-brew.webp',
      dietaryTags: ['VEGAN'], iced: true, caffeineFree: false, bestseller: false,
      available: true, stockQuantity: 28, customizable: true, customizationType: 'COFFEE',
    },
    {
      id: 12, categoryId: 3, name: 'Cucumber Mint Cold Brew', slug: 'cucumber-mint-cold-brew',
      description: 'Ultra-refreshing Seaface cooler combining cucumber ribbon, garden mint, and smooth cold brew.',
      tastingNotes: 'Cool cucumber, fresh mint, honeyed malt', origin: 'Biligirirangana Hills',
      price: 270, imageUrl: '/images/cucumber-cold-brew.webp',
      dietaryTags: ['VEGAN'], iced: true, caffeineFree: false, bestseller: false,
      available: true, stockQuantity: 24, customizable: true, customizationType: 'COFFEE',
    },
    {
      id: 13, categoryId: 3, name: 'Sweet Cream Cold Brew', slug: 'sweet-cream-cold-brew',
      description: 'Velvety cold brew crowned with lightly salted vanilla sweet cream pouring slowly through ice.',
      tastingNotes: 'Vanilla bean, cream, dark roast', origin: 'Kova Cold Blend',
      price: 280, imageUrl: '/images/sweet-cream-cold-brew.webp',
      dietaryTags: ['VEG'], iced: true, caffeineFree: false, bestseller: true,
      available: true, stockQuantity: 32, customizable: true, customizationType: 'COFFEE',
    },
    // Manual Pour-Overs (4)
    {
      id: 14, categoryId: 4, name: 'Origami Pour Over', slug: 'origami-pour-over',
      description: 'Ribbed ceramic extraction highlighting delicate florals and honeyed stone-fruit acidity.',
      tastingNotes: 'Jasmine, white peach, bergamot', origin: 'Chikmagalur Washed',
      price: 310, imageUrl: '/images/origami-pour-over.webp',
      dietaryTags: ['VEGAN'], iced: false, caffeineFree: false, bestseller: true,
      available: true, stockQuantity: 20, customizable: true, customizationType: 'POUR_OVER',
    },
    {
      id: 15, categoryId: 4, name: 'Chemex Carafe', slug: 'chemex-carafe',
      description: 'Brewed for two through bonded paper filters for an astonishingly clean, sparkling cup.',
      tastingNotes: 'Mandarin, green tea, brown sugar', origin: 'Ratnagiri Estate',
      price: 440, imageUrl: '/images/chemex-carafe.webp',
      dietaryTags: ['VEGAN'], iced: false, caffeineFree: false, bestseller: false,
      available: true, stockQuantity: 15, customizable: true, customizationType: 'POUR_OVER',
    },
    {
      id: 16, categoryId: 4, name: 'AeroPress Reserve', slug: 'aeropress-reserve',
      description: 'Precision immersion brew producing full, rounded sweetness with a silky cacao mouthfeel.',
      tastingNotes: 'Red plum, milk chocolate, cane sugar', origin: 'Coorg Honey Process',
      price: 290, imageUrl: '/images/aeropress.webp',
      dietaryTags: ['VEGAN'], iced: false, caffeineFree: false, bestseller: false,
      available: true, stockQuantity: 22, customizable: true, customizationType: 'POUR_OVER',
    },
    {
      id: 17, categoryId: 4, name: 'French Press Pot', slug: 'french-press-pot',
      description: 'Unfiltered immersion pot preserving rich coffee oils, toasted spice, and lingering warmth.',
      tastingNotes: 'Roasted almond, dark cocoa, molasses', origin: 'Baba Budangiri',
      price: 320, imageUrl: '/images/french-press.webp',
      dietaryTags: ['VEGAN'], iced: false, caffeineFree: false, bestseller: false,
      available: true, stockQuantity: 18, customizable: true, customizationType: 'POUR_OVER',
    },
    // All-Day Breakfast & Toasts (5)
    {
      id: 18, categoryId: 5, name: 'Akuri Scramble on Sourdough', slug: 'akuri-scramble-on-sourdough',
      description: 'Soft-scrambled Parsi-style eggs folded with green chillies, coriander, and warm toasted sourdough.',
      tastingNotes: 'Warm cumin, butter, fresh herb', origin: 'Farm-fresh eggs & local levain',
      price: 420, imageUrl: '/images/akuri-sourdough.webp',
      dietaryTags: ['EGG'], iced: false, caffeineFree: true, bestseller: true,
      available: true, stockQuantity: 26, customizable: true, customizationType: 'FOOD',
    },
    {
      id: 19, categoryId: 5, name: 'Turkish Eggs (Çılbır)', slug: 'turkish-eggs-cilbir',
      description: 'Two poached eggs resting over whipped garlic dill yoghurt, finished with Aleppo chilli butter.',
      tastingNotes: 'Tangy yoghurt, smoked chilli, dill', origin: 'Served with blistered sourdough',
      price: 450, imageUrl: '/images/turkish-eggs.webp',
      dietaryTags: ['EGG'], iced: false, caffeineFree: true, bestseller: true,
      available: true, stockQuantity: 20, customizable: true, customizationType: 'FOOD',
    },
    {
      id: 20, categoryId: 5, name: 'Classic Shakshuka', slug: 'classic-shakshuka',
      description: 'Cast-iron skillet of slow-simmered roasted tomato, bell pepper, cumin, feta, and baked eggs.',
      tastingNotes: 'Smoky tomato, paprika, creamy feta', origin: 'All-day skillet',
      price: 460, imageUrl: '/images/shakshuka.webp',
      dietaryTags: ['EGG'], iced: false, caffeineFree: true, bestseller: false,
      available: true, stockQuantity: 18, customizable: true, customizationType: 'FOOD',
    },
    {
      id: 21, categoryId: 5, name: 'Java Eggs Benedict', slug: 'java-eggs-benedict',
      description: 'Poached eggs on house brioche with espresso-rubbed bacon or sautéed mushrooms and silky hollandaise.',
      tastingNotes: 'Velvety citrus butter, savory brioche', origin: 'Weekend favorite',
      price: 490, imageUrl: '/images/eggs-benedict.webp',
      dietaryTags: ['EGG'], iced: false, caffeineFree: true, bestseller: false,
      available: true, stockQuantity: 14, customizable: true, customizationType: 'FOOD',
    },
    {
      id: 22, categoryId: 5, name: 'Chilli Cheese Sourdough Toast', slug: 'chilli-cheese-sourdough-toast',
      description: 'Aged cheddar, blistered green chilli, charred corn, and scallion butter broiled to a golden crust.',
      tastingNotes: 'Melted cheddar, gentle heat, crisp crumb', origin: 'Worli bakery levain',
      price: 340, imageUrl: '/images/chilli-cheese-toast.webp',
      dietaryTags: ['VEG'], iced: false, caffeineFree: true, bestseller: false,
      available: true, stockQuantity: 30, customizable: true, customizationType: 'FOOD',
    },
    // Grain Bowls & Plates (4)
    {
      id: 23, categoryId: 6, name: 'Mediterranean Falafel Bowl', slug: 'mediterranean-falafel-bowl',
      description: 'Herb falafel, lemon hummus, charred zucchini, pickled onions, feta, and herbed quinoa.',
      tastingNotes: 'Tahini, lemon zest, crisp herbs', origin: 'Seasonal local produce',
      price: 480, imageUrl: '/images/mediterranean-bowl.webp',
      dietaryTags: ['VEG'], iced: false, caffeineFree: true, bestseller: true,
      available: true, stockQuantity: 22, customizable: true, customizationType: 'FOOD',
    },
    {
      id: 24, categoryId: 6, name: 'Chicken Makhani Rice Bowl', slug: 'chicken-makhani-rice-bowl',
      description: 'Chargrilled chicken thighs in velvet tomato-butter gravy over fragrant jeera basmati and kachumber.',
      tastingNotes: 'Kasuri methi, smoky char, rich butter', origin: 'Mumbai comfort bowl',
      price: 520, imageUrl: '/images/chicken-makhani-bowl.webp',
      dietaryTags: ['NON_VEG'], iced: false, caffeineFree: true, bestseller: false,
      available: true, stockQuantity: 19, customizable: true, customizationType: 'FOOD',
    },
    {
      id: 25, categoryId: 6, name: 'Asian Peanut Crunch Bowl', slug: 'asian-peanut-crunch-bowl',
      description: 'Glazed tofu, sesame soba, red cabbage, edamame, crispy shallots, and ginger peanut dressing.',
      tastingNotes: 'Toasted sesame, lime, roasted peanut', origin: 'Plant-based kitchen',
      price: 470, imageUrl: '/images/asian-peanut-bowl.webp',
      dietaryTags: ['VEGAN'], iced: false, caffeineFree: true, bestseller: false,
      available: true, stockQuantity: 20, customizable: true, customizationType: 'FOOD',
    },
    {
      id: 26, categoryId: 6, name: 'Peri Peri Paneer Wrap', slug: 'peri-peri-paneer-wrap',
      description: 'Smoky peri peri cottage cheese, charred peppers, mint slaw, and lime crema toasted in tortilla.',
      tastingNotes: 'Smoky chilli, cooling mint, crisp wrap', origin: 'Handheld favorite',
      price: 380, imageUrl: '/images/peri-paneer-wrap.webp',
      dietaryTags: ['VEG'], iced: false, caffeineFree: true, bestseller: false,
      available: true, stockQuantity: 25, customizable: true, customizationType: 'FOOD',
    },
    // Bakery & Desserts (4)
    {
      id: 27, categoryId: 7, name: 'Brown Butter Sea-Salt Brownie', slug: 'brown-butter-sea-salt-brownie',
      description: 'Fudgy 70% dark chocolate brownie baked with nutty brown butter and finished with sea-salt flakes.',
      tastingNotes: 'Deep fudge, browned butter, salt flake', origin: 'Small-batch oven',
      price: 240, imageUrl: '/images/brown-butter-brownie.webp',
      dietaryTags: ['EGG', 'VEG'], iced: false, caffeineFree: true, bestseller: true,
      available: true, stockQuantity: 28, customizable: true, customizationType: 'DESSERT',
    },
    {
      id: 28, categoryId: 7, name: 'Burnt Basque Cheesecake', slug: 'burnt-basque-cheesecake',
      description: 'Caramelized blistered top opening to a custard-soft vanilla cream cheese center.',
      tastingNotes: 'Burnt sugar, rich cream, vanilla', origin: 'Baked fresh each morning',
      price: 360, imageUrl: '/images/basque-cheesecake.webp',
      dietaryTags: ['EGG', 'VEG'], iced: false, caffeineFree: true, bestseller: true,
      available: true, stockQuantity: 7, customizable: true, customizationType: 'DESSERT',
    },
    {
      id: 29, categoryId: 7, name: 'Butter Croissant', slug: 'butter-croissant',
      description: '27-layer laminated sourdough croissant baked golden with cultured French-style butter.',
      tastingNotes: 'Crisp honeycomb layers, cultured butter', origin: 'Morning viennoiserie',
      price: 210, imageUrl: '/images/butter-croissant.webp',
      dietaryTags: ['VEG'], iced: false, caffeineFree: true, bestseller: false,
      available: true, stockQuantity: 16, customizable: false, customizationType: 'DESSERT',
    },
    {
      id: 30, categoryId: 7, name: 'Espresso Tiramisu', slug: 'espresso-tiramisu',
      description: 'House ladyfingers soaked in Kova espresso layered with mascarpone zabaglione and cocoa.',
      tastingNotes: 'Bold espresso, silky mascarpone', origin: 'Chilled dessert cup',
      price: 350, imageUrl: '/images/espresso-tiramisu.webp',
      dietaryTags: ['EGG', 'VEG'], iced: true, caffeineFree: false, bestseller: false,
      available: true, stockQuantity: 6, customizable: true, customizationType: 'DESSERT',
    },
    // Matcha, Teas & Smoothies (5)
    {
      id: 31, categoryId: 8, name: 'Uji Ceremonial Matcha Latte', slug: 'uji-ceremonial-matcha-latte',
      description: 'First-harvest Kyoto green tea hand-whisked with bamboo chasen into silky steamed milk.',
      tastingNotes: 'Sweet umami, soft grass, creamy finish', origin: 'Uji, Kyoto',
      price: 320, imageUrl: '/images/uji-matcha.webp',
      dietaryTags: ['VEG'], iced: false, caffeineFree: false, bestseller: true,
      available: true, stockQuantity: 30, customizable: true, customizationType: 'COFFEE',
    },
    {
      id: 32, categoryId: 8, name: 'Iced Strawberry Matcha Cloud', slug: 'iced-strawberry-matcha-cloud',
      description: 'Macerated Mahabaleshwar strawberries layered under cold milk and emerald Uji matcha.',
      tastingNotes: 'Ripe berry, silky oat, bright tea', origin: 'Mahabaleshwar & Uji',
      price: 350, imageUrl: '/images/strawberry-matcha.webp',
      dietaryTags: ['VEG'], iced: true, caffeineFree: false, bestseller: true,
      available: true, stockQuantity: 24, customizable: true, customizationType: 'COFFEE',
    },
    {
      id: 33, categoryId: 8, name: 'Spiced Masala Chai Latte', slug: 'spiced-masala-chai-latte',
      description: 'Single-estate Assam CTC simmered with crushed ginger, clove, star anise, and green cardamom.',
      tastingNotes: 'Warm ginger, sweet spice, bold malt', origin: 'Upper Assam',
      price: 220, imageUrl: '/images/masala-chai.webp',
      dietaryTags: ['VEG'], iced: false, caffeineFree: false, bestseller: false,
      available: true, stockQuantity: 45, customizable: true, customizationType: 'COFFEE',
    },
    {
      id: 34, categoryId: 8, name: 'Kashmiri Kahwa Infusion', slug: 'kashmiri-kahwa-infusion',
      description: 'Soothing amber tisane steeped with Pampore saffron strands, cinnamon bark, and slivered almonds.',
      tastingNotes: 'Saffron floral, warm cinnamon, almond', origin: 'Pampore Valley',
      price: 240, imageUrl: '/images/kashmiri-kahwa.webp',
      dietaryTags: ['VEGAN'], iced: false, caffeineFree: true, bestseller: false,
      available: true, stockQuantity: 32, customizable: true, customizationType: 'POUR_OVER',
    },
    {
      id: 35, categoryId: 8, name: 'Mango Passion Berry Smoothie', slug: 'mango-passion-berry-smoothie',
      description: 'Alphonso mango blended thick with passion fruit, raspberries, chia seeds, and coconut milk.',
      tastingNotes: 'Tropical mango, tart passion fruit', origin: 'Ratnagiri Alphonso',
      price: 310, imageUrl: '/images/mango-smoothie.webp',
      dietaryTags: ['VEGAN'], iced: true, caffeineFree: true, bestseller: false,
      available: true, stockQuantity: 22, customizable: false, customizationType: 'DESSERT',
    },
    // Expanded Signatures (+2)
    {
      id: 36, categoryId: 2, name: 'Vietnamese Iced Coffee', slug: 'vietnamese-iced-coffee',
      description: 'Slow-dripped dark roast poured over thick sweetened condensed milk and cracked crystal ice.',
      tastingNotes: 'Velvet caramel, roasted cocoa, bold punch', origin: 'Coorg Dark Roast',
      price: 270, imageUrl: '/images/vietnamese-iced.webp',
      dietaryTags: ['VEG'], iced: true, caffeineFree: false, bestseller: true,
      available: true, stockQuantity: 42, customizable: true, customizationType: 'COFFEE',
    },
    {
      id: 37, categoryId: 2, name: 'Biscoff Cookie Butter Latte', slug: 'biscoff-cookie-butter-latte',
      description: 'Double espresso whisked with caramelized lotus biscuit butter, milk, and spiced crumb rim.',
      tastingNotes: 'Caramel biscuit, cinnamon, velvety espresso', origin: 'Kova House Blend',
      price: 330, imageUrl: '/images/biscoff-latte.webp',
      dietaryTags: ['VEG'], iced: false, caffeineFree: false, bestseller: false,
      available: true, stockQuantity: 28, customizable: true, customizationType: 'COFFEE',
    },
    // Expanded Cold Brew (+1)
    {
      id: 38, categoryId: 3, name: 'Yuzu Honey Cold Brew', slug: 'yuzu-honey-cold-brew',
      description: 'Sparkling Japanese yuzu juice and wildflower honey lifted over bright 18-hour cold brew.',
      tastingNotes: 'Zesty yuzu, floral honey, crisp roast', origin: 'Ratnagiri Estate',
      price: 300, imageUrl: '/images/yuzu-honey-cold-brew.webp',
      dietaryTags: ['VEG'], iced: true, caffeineFree: false, bestseller: false,
      available: true, stockQuantity: 26, customizable: true, customizationType: 'COFFEE',
    },
    // Expanded Breakfast (+1)
    {
      id: 39, categoryId: 5, name: 'Smashed Avocado & Poached Egg Toast', slug: 'smashed-avocado-poached-egg-toast',
      description: 'Chunky lime avocado, dukkah crunch, cherry tomatoes, microgreens, and soft poached egg on levain.',
      tastingNotes: 'Creamy avocado, citrus dukkah, toasted sourdough', origin: 'Worli morning kitchen',
      price: 440, imageUrl: '/images/avocado-poached-toast.webp',
      dietaryTags: ['EGG'], iced: false, caffeineFree: true, bestseller: true,
      available: true, stockQuantity: 24, customizable: true, customizationType: 'FOOD',
    },
    // Expanded Bowls & Plates (+2)
    {
      id: 40, categoryId: 6, name: 'Mexican Fajita Burrito Bowl', slug: 'mexican-fajita-burrito-bowl',
      description: 'Chipotle peppers, charred sweet corn, black beans, guacamole, lime cilantro rice, and crisp nachos.',
      tastingNotes: 'Smoky chipotle, bright lime, creamy avo', origin: 'All-day kitchen',
      price: 490, imageUrl: '/images/fajita-bowl.webp',
      dietaryTags: ['VEG'], iced: false, caffeineFree: true, bestseller: false,
      available: true, stockQuantity: 20, customizable: true, customizationType: 'FOOD',
    },
    {
      id: 41, categoryId: 6, name: 'Truffle Mushroom Sourdough Melt', slug: 'truffle-mushroom-sourdough-melt',
      description: 'Thyme-roasted cremini mushrooms, caramelized onions, aged gruyere, and black truffle butter pressed golden.',
      tastingNotes: 'Earthy truffle, nutty cheese, crisp levain', origin: 'Hot panini press',
      price: 430, imageUrl: '/images/truffle-mushroom-melt.webp',
      dietaryTags: ['VEG'], iced: false, caffeineFree: true, bestseller: false,
      available: true, stockQuantity: 18, customizable: true, customizationType: 'FOOD',
    },
    // Expanded Bakery & Desserts (+1)
    {
      id: 42, categoryId: 7, name: 'Pistachio Rose Tres Leches', slug: 'pistachio-rose-tres-leches',
      description: 'Cardamom sponge soaked in three milks, crowned with rose mascarpone whip and roasted Iranian pistachios.',
      tastingNotes: 'Floral rose, sweet pistachio, airy sponge', origin: 'Chilled patisserie',
      price: 380, imageUrl: '/images/pistachio-tres-leches.webp',
      dietaryTags: ['EGG', 'VEG'], iced: true, caffeineFree: true, bestseller: true,
      available: true, stockQuantity: 12, customizable: true, customizationType: 'DESSERT',
    },
  ];

  return { categories, menuItems };
}

export function createSeedDatabase() {
  const { categories, menuItems } = createMenuSeed();
  const users = [
    {
      id: 1,
      name: 'Arjun Mehta',
      email: 'admin@kovaroasters.in',
      phone: '+91 98201 11223',
      password: 'Admin@123',
      role: 'ADMIN',
      enabled: true,
      createdAt: daysAgoIso(90),
    },
    {
      id: 2,
      name: 'Maya Deshmukh',
      email: 'maya@kovaroasters.in',
      phone: '+91 98204 55678',
      password: 'Maya@123',
      role: 'USER',
      enabled: true,
      createdAt: daysAgoIso(32),
    },
    {
      id: 3,
      name: 'Rohan Kulkarni',
      email: 'rohan@example.com',
      phone: '+91 98192 33445',
      password: 'User@123',
      role: 'USER',
      enabled: true,
      createdAt: daysAgoIso(20),
    },
  ];

  const promos = [
    {
      id: 1, code: 'FIRSTBREW',
      description: '20% off your first order (up to ₹200)',
      discountType: 'PERCENTAGE', discountValue: 20, minOrderAmount: 0, maxDiscountAmount: 200,
      firstOrderOnly: true, active: true, expiresAt: daysFromNowDate(180), usageLimit: 500, timesUsed: 14,
    },
    {
      id: 2, code: 'WORLI15',
      description: '15% off orders above ₹400 (up to ₹150)',
      discountType: 'PERCENTAGE', discountValue: 15, minOrderAmount: 400, maxDiscountAmount: 150,
      firstOrderOnly: false, active: true, expiresAt: daysFromNowDate(120), usageLimit: 500, timesUsed: 29,
    },
    {
      id: 3, code: 'MORNING50',
      description: 'Flat ₹50 off orders above ₹250',
      discountType: 'FIXED', discountValue: 50, minOrderAmount: 250, maxDiscountAmount: 50,
      firstOrderOnly: false, active: true, expiresAt: daysFromNowDate(120), usageLimit: 500, timesUsed: 41,
    },
  ];

  const orderTemplates = [
    { id: 1, daysAgo: 6, userId: 2, type: 'DINE_IN', table: 'T2', status: 'COMPLETED', items: [[6, 1], [18, 1], [27, 1]] },
    { id: 2, daysAgo: 6, userId: 3, type: 'PICKUP', status: 'COMPLETED', items: [[10, 2], [22, 1]] },
    { id: 3, daysAgo: 5, userId: 2, type: 'DELIVERY', status: 'COMPLETED', items: [[14, 1], [23, 1]] },
    { id: 4, daysAgo: 5, userId: 3, type: 'DINE_IN', table: 'T7', status: 'COMPLETED', items: [[2, 2], [28, 1]] },
    { id: 5, daysAgo: 4, userId: 2, type: 'PICKUP', status: 'COMPLETED', items: [[7, 2], [29, 2]] },
    { id: 6, daysAgo: 4, userId: 3, type: 'DINE_IN', table: 'T4', status: 'COMPLETED', items: [[19, 1], [10, 1], [30, 1]] },
    { id: 7, daysAgo: 3, userId: 2, type: 'DELIVERY', status: 'COMPLETED', items: [[24, 1], [13, 2]] },
    { id: 8, daysAgo: 3, userId: 3, type: 'PICKUP', status: 'COMPLETED', items: [[6, 2], [27, 2]] },
    { id: 9, daysAgo: 2, userId: 2, type: 'DINE_IN', table: 'T1', status: 'COMPLETED', items: [[15, 1], [20, 1]] },
    { id: 10, daysAgo: 2, userId: 3, type: 'DELIVERY', status: 'COMPLETED', items: [[25, 2], [11, 1]] },
    { id: 11, daysAgo: 1, userId: 2, type: 'PICKUP', status: 'COMPLETED', items: [[2, 1], [18, 1], [27, 1]] },
    { id: 12, daysAgo: 1, userId: 3, type: 'DINE_IN', table: 'T5', status: 'COMPLETED', items: [[6, 1], [26, 2]] },
    { id: 13, daysAgo: 0, userId: 2, type: 'PICKUP', status: 'PREPARING', items: [[10, 1], [23, 1]] },
    { id: 14, daysAgo: 0, userId: 3, type: 'DINE_IN', table: 'T3', status: 'PLACED', items: [[14, 1], [28, 1]] },
    { id: 15, daysAgo: 0, userId: 2, type: 'DELIVERY', status: 'READY', items: [[7, 2], [19, 1]] },
  ];

  const orders = orderTemplates.map((t, idx) => {
    const user = users.find((u) => u.id === t.userId);
    const items = t.items.map(([itemId, qty], li) => {
      const m = menuItems.find((x) => x.id === itemId);
      return {
        id: idx * 10 + li + 1,
        menuItemId: m.id,
        itemNameSnapshot: m.name,
        itemImageSnapshot: m.imageUrl,
        selectedOptionsSummary: m.customizationType === 'COFFEE' ? summarizeOptions(defaultOptionsFor(m)) : '',
        unitPrice: m.price,
        quantity: qty,
        lineTotal: m.price * qty,
      };
    });
    const subtotal = items.reduce((sum, x) => sum + x.lineTotal, 0);
    const taxAmount = Math.round(subtotal * 0.05 * 100) / 100;
    const deliveryFee = t.type === 'DELIVERY' && subtotal < 500 ? 40 : 0;
    const totalAmount = Math.round((subtotal + taxAmount + deliveryFee) * 100) / 100;
    const ts = daysAgoIso(t.daysAgo, 9 + (idx % 9), (idx * 17) % 55);
    return {
      id: t.id,
      orderNumber: `KV-${new Date().getFullYear()}-${1001 + idx}`,
      userId: user.id,
      customerName: user.name,
      customerEmail: user.email,
      orderType: t.type,
      tableNumber: t.table || null,
      pickupTime: t.type === 'PICKUP' ? '11:30 AM' : null,
      deliveryAddress: t.type === 'DELIVERY' ? 'Flat 12B, Sea Breeze Towers, Worli, Mumbai' : null,
      paymentMethod: idx % 3 === 0 ? 'UPI' : idx % 3 === 1 ? 'CARD' : 'PAY_AT_COUNTER',
      paymentStatus: idx % 3 === 2 ? 'PAY_AT_COUNTER' : 'SIMULATED_PAID',
      status: t.status,
      promoCode: null,
      subtotal,
      discountAmount: 0,
      taxAmount,
      deliveryFee,
      totalAmount,
      customerNotes: idx === 13 ? 'Less ice on pour-over please.' : '',
      createdAt: ts,
      updatedAt: ts,
      items,
    };
  });

  const reviews = [
    { id: 1, menuItemId: 6, userId: 2, userName: 'Maya Deshmukh', rating: 5, comment: 'That hint of flaky sea salt balances the dark cocoa perfectly. My daily Worli ritual.', createdAt: daysAgoIso(5) },
    { id: 2, menuItemId: 10, userId: 3, userName: 'Rohan Kulkarni', rating: 5, comment: 'Crisp, bright, and genuinely refreshing in Mumbai humidity. Best citrus cold brew in town.', createdAt: daysAgoIso(4) },
    { id: 3, menuItemId: 14, userId: 2, userName: 'Maya Deshmukh', rating: 5, comment: 'Delicate floral cup — you can actually taste the peach notes as it cools.', createdAt: daysAgoIso(3) },
    { id: 4, menuItemId: 18, userId: 2, userName: 'Maya Deshmukh', rating: 5, comment: 'Soft, warmly spiced Akuri on properly blistered sourdough. Pairs brilliantly with a Flat White.', createdAt: daysAgoIso(2) },
    { id: 5, menuItemId: 27, userId: 3, userName: 'Rohan Kulkarni', rating: 5, comment: 'Nutty brown butter edge with a molten fudgy center. Always grab one with espresso.', createdAt: daysAgoIso(2) },
    { id: 6, menuItemId: 23, userId: 2, userName: 'Maya Deshmukh', rating: 4, comment: 'Super generous hummus and vibrant pickled veg. Great post-walk lunch.', createdAt: daysAgoIso(1) },
    { id: 7, menuItemId: 2, userId: 3, userName: 'Rohan Kulkarni', rating: 5, comment: 'Consistently silky microfoam and sweet caramel espresso balance.', createdAt: daysAgoIso(1) },
    { id: 8, menuItemId: 28, userId: 3, userName: 'Rohan Kulkarni', rating: 5, comment: 'Caramelized crust and custard-soft inside — worth coming before it sells out.', createdAt: daysAgoIso(1) },
    { id: 9, menuItemId: 19, userId: 3, userName: 'Rohan Kulkarni', rating: 4, comment: 'Smoky Aleppo butter with whipped garlicky yoghurt — deeply comforting.', createdAt: daysAgoIso(3) },
  ];

  const favorites = [
    { userId: 2, menuItemId: 6 },
    { userId: 2, menuItemId: 10 },
    { userId: 2, menuItemId: 18 },
    { userId: 2, menuItemId: 27 },
  ];

  const reservations = [
    {
      id: 1, reservationCode: 'RSV-4102', userId: 2,
      guestName: 'Maya Deshmukh', guestPhone: '+91 98204 55678',
      reservationDate: daysFromNowDate(1), timeSlot: '09:30', partySize: 2,
      seatingZone: 'WINDOW_SEAFACE', occasion: 'Morning coffee', notes: 'Corner seat if free',
      status: 'CONFIRMED', createdAt: daysAgoIso(1), updatedAt: daysAgoIso(1),
    },
    {
      id: 2, reservationCode: 'RSV-4108', userId: 3,
      guestName: 'Rohan Kulkarni', guestPhone: '+91 98192 33445',
      reservationDate: daysFromNowDate(2), timeSlot: '18:00', partySize: 4,
      seatingZone: 'GARDEN_COURTYARD', occasion: 'Catch-up', notes: '',
      status: 'PENDING', createdAt: daysAgoIso(0), updatedAt: daysAgoIso(0),
    },
  ];

  return {
    categories,
    menuItems,
    users,
    promos,
    orders,
    reviews,
    favorites,
    reservations,
    carts: {},
    counters: {
      user: 4,
      menuItem: 43,
      cartItem: 1,
      order: 16,
      orderItem: 200,
      promo: 4,
      review: 10,
      reservation: 3,
    },
  };
}
