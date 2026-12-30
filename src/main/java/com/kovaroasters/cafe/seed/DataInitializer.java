package com.kovaroasters.cafe.seed;

import com.kovaroasters.cafe.config.AppProperties;
import com.kovaroasters.cafe.entity.*;
import com.kovaroasters.cafe.entity.enums.*;
import com.kovaroasters.cafe.repository.*;
import com.kovaroasters.cafe.service.CustomizationPricingService;
import com.kovaroasters.cafe.service.ReviewService;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class DataInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final AppProperties props;
    private final CategoryRepository categoryRepo;
    private final MenuItemRepository menuRepo;
    private final UserRepository userRepo;
    private final PromoCodeRepository promoRepo;
    private final OrderRepository orderRepo;
    private final ReviewRepository reviewRepo;
    private final FavoriteRepository favoriteRepo;
    private final ReservationRepository reservationRepo;
    private final InventoryItemRepository inventoryRepo;
    private final RewardItemRepository rewardRepo;
    private final LoyaltyTransactionRepository loyaltyTxRepo;
    private final SavedAddressRepository addressRepo;
    private final NotificationRepository notificationRepo;
    private final AuditLogRepository auditRepo;
    private final PasswordEncoder passwordEncoder;
    private final ReviewService reviewService;
    private final JdbcTemplate jdbcTemplate;

    public DataInitializer(
        AppProperties props, CategoryRepository categoryRepo, MenuItemRepository menuRepo,
        UserRepository userRepo, PromoCodeRepository promoRepo, OrderRepository orderRepo,
        ReviewRepository reviewRepo, FavoriteRepository favoriteRepo, ReservationRepository reservationRepo,
        InventoryItemRepository inventoryRepo, RewardItemRepository rewardRepo,
        LoyaltyTransactionRepository loyaltyTxRepo, SavedAddressRepository addressRepo,
        NotificationRepository notificationRepo, AuditLogRepository auditRepo,
        PasswordEncoder passwordEncoder, ReviewService reviewService, JdbcTemplate jdbcTemplate
    ) {
        this.props = props;
        this.categoryRepo = categoryRepo;
        this.menuRepo = menuRepo;
        this.userRepo = userRepo;
        this.promoRepo = promoRepo;
        this.orderRepo = orderRepo;
        this.reviewRepo = reviewRepo;
        this.favoriteRepo = favoriteRepo;
        this.reservationRepo = reservationRepo;
        this.inventoryRepo = inventoryRepo;
        this.rewardRepo = rewardRepo;
        this.loyaltyTxRepo = loyaltyTxRepo;
        this.addressRepo = addressRepo;
        this.notificationRepo = notificationRepo;
        this.auditRepo = auditRepo;
        this.passwordEncoder = passwordEncoder;
        this.reviewService = reviewService;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!props.getSeed().isEnabled() && !props.getSeed().isCatalogOnly()) return;
        if (categoryRepo.count() > 0 || userRepo.count() > 0) {
            log.info("Database already seeded — skipping DataInitializer.");
            return;
        }

        log.info("Seeding Kova Roasters Worli café catalog...");

        // Categories
        Category c1 = categoryRepo.save(new Category("Espresso & Classics", "espresso-classics", "Balanced house-blend shots and velvety microfoam.", 1));
        Category c2 = categoryRepo.save(new Category("Signature Brews", "signature-brews", "House-crafted originals inspired by coastal Mumbai.", 2));
        Category c3 = categoryRepo.save(new Category("Cold Brew Bar", "cold-brew", "18-hour slow-steeped infusions with bright botanical twists.", 3));
        Category c4 = categoryRepo.save(new Category("Manual Pour-Overs", "pour-overs", "Single-origin Indian estates brewed precisely to order.", 4));
        Category c5 = categoryRepo.save(new Category("All-Day Breakfast & Toasts", "breakfast-toasts", "Warm sourdough plates and spiced morning comforts.", 5));
        Category c6 = categoryRepo.save(new Category("Grain Bowls & Plates", "bowls-plates", "Wholesome, bold bowls built for long café afternoons.", 6));
        Category c7 = categoryRepo.save(new Category("Bakery & Desserts", "bakery-desserts", "Small-batch bakes made to pair with espresso.", 7));
        Category c8 = categoryRepo.save(new Category("Matcha, Teas & Smoothies", "matcha-teas", "Ceremonial Uji matcha, house chai, herbal infusions, and fruit blends.", 8));

        Map<String, MenuItem> m = new LinkedHashMap<>();
        // Espresso & Classics (5)
        add(m, c1, "Double Espresso", "double-espresso", "Two syrupy shots pulled from our medium-roast Chikmagalur and Baba Budangiri blend.", "Dark cocoa, toasted hazelnut, fig", "Chikmagalur & Coorg", "190", "espresso-double", List.of("VEGAN"), false, false, false, 80, true, CustomizationType.COFFEE);
        add(m, c1, "Silky Flat White", "silky-flat-white", "A double ristretto folded under glossy, finely steamed milk for natural sweetness.", "Caramel, sweet cream, almond", "Kova House Blend", "250", "flat-white", List.of("VEG"), false, false, true, 60, true, CustomizationType.COFFEE);
        add(m, c1, "Cortado", "cortado", "Equal parts rich espresso and warm velvety milk served short in fluted glass.", "Roasted walnut, milk chocolate", "Kova House Blend", "230", "cortado", List.of("VEG"), false, false, false, 55, true, CustomizationType.COFFEE);
        add(m, c1, "Cappuccino", "cappuccino", "Classic balanced thirds of espresso, steamed milk, and airy microfoam.", "Toffee, biscotti, bright finish", "Kova House Blend", "240", "cappuccino", List.of("VEG"), false, false, false, 70, true, CustomizationType.COFFEE);
        add(m, c1, "Classic Americano", "classic-americano", "Clean double espresso lengthened with filtered water over hot steam or crisp ice.", "Brown sugar, gentle citrus", "Chikmagalur Washed", "200", "americano", List.of("VEGAN"), true, false, false, 90, true, CustomizationType.COFFEE);
        // Signature Brews (4)
        add(m, c2, "Sea Salt Mocha", "sea-salt-mocha", "Single-origin dark chocolate melted with double espresso, silky milk, and flaky sea salt.", "70% cacao, sea salt, caramel", "Idukki Cacao & Coorg", "290", "sea-salt-mocha", List.of("VEG"), false, false, true, 45, true, CustomizationType.COFFEE);
        add(m, c2, "Spiced Jaggery Latte", "spiced-jaggery-latte", "Warm espresso swirled with organic palm jaggery, freshly crushed green cardamom, and cinnamon.", "Palm jaggery, cardamom, clove", "Kolhapur & Chikmagalur", "280", "jaggery-latte", List.of("VEG"), false, false, true, 40, true, CustomizationType.COFFEE);
        add(m, c2, "Cardamom Vanilla Latte", "cardamom-vanilla-latte", "House-steeped Madagascar vanilla syrup lifted with aromatic Malabar cardamom pods.", "Sweet vanilla, botanical spice", "Kova House Blend", "270", "cardamom-latte", List.of("VEG"), true, false, false, 38, true, CustomizationType.COFFEE);
        add(m, c2, "Java Chip Frappe", "java-chip-frappe", "Blended cold espresso, dark chocolate shards, silky cream, and a crisp cocoa dusting.", "Fudge, crisp chocolate, bold coffee", "Kova House Blend", "310", "java-chip-frappe", List.of("VEG"), true, false, false, 30, true, CustomizationType.COFFEE);
        // Cold Brew Bar (4)
        add(m, c3, "Citrus Cold Brew", "citrus-cold-brew", "18-hour cold-steeped Ratnagiri roast brightened with cold-pressed orange peel and tonic mist.", "Seville orange, crisp cacao, zest", "Ratnagiri Estate", "260", "citrus-cold-brew", List.of("VEGAN"), true, false, true, 35, true, CustomizationType.COFFEE);
        add(m, c3, "Elderflower Tonic Cold Brew", "elderflower-tonic-cold-brew", "Floral elderflower tonic layered beneath a slow float of single-origin cold brew.", "Elderflower, pear, sparkling finish", "Chikmagalur Natural", "290", "elderflower-cold-brew", List.of("VEGAN"), true, false, false, 28, true, CustomizationType.COFFEE);
        add(m, c3, "Cucumber Mint Cold Brew", "cucumber-mint-cold-brew", "Ultra-refreshing Seaface cooler combining cucumber ribbon, garden mint, and smooth cold brew.", "Cool cucumber, fresh mint, honeyed malt", "Biligirirangana Hills", "270", "cucumber-cold-brew", List.of("VEGAN"), true, false, false, 24, true, CustomizationType.COFFEE);
        add(m, c3, "Sweet Cream Cold Brew", "sweet-cream-cold-brew", "Velvety cold brew crowned with lightly salted vanilla sweet cream pouring slowly through ice.", "Vanilla bean, cream, dark roast", "Kova Cold Blend", "280", "sweet-cream-cold-brew", List.of("VEG"), true, false, true, 32, true, CustomizationType.COFFEE);
        // Manual Pour-Overs (4)
        add(m, c4, "Origami Pour Over", "origami-pour-over", "Ribbed ceramic extraction highlighting delicate florals and honeyed stone-fruit acidity.", "Jasmine, white peach, bergamot", "Chikmagalur Washed", "310", "origami-pour-over", List.of("VEGAN"), false, false, true, 20, true, CustomizationType.POUR_OVER);
        add(m, c4, "Chemex Carafe", "chemex-carafe", "Brewed for two through bonded paper filters for an astonishingly clean, sparkling cup.", "Mandarin, green tea, brown sugar", "Ratnagiri Estate", "440", "chemex-carafe", List.of("VEGAN"), false, false, false, 15, true, CustomizationType.POUR_OVER);
        add(m, c4, "AeroPress Reserve", "aeropress-reserve", "Precision immersion brew producing full, rounded sweetness with a silky cacao mouthfeel.", "Red plum, milk chocolate, cane sugar", "Coorg Honey Process", "290", "aeropress", List.of("VEGAN"), false, false, false, 22, true, CustomizationType.POUR_OVER);
        add(m, c4, "French Press Pot", "french-press-pot", "Unfiltered immersion pot preserving rich coffee oils, toasted spice, and lingering warmth.", "Roasted almond, dark cocoa, molasses", "Baba Budangiri", "320", "french-press", List.of("VEGAN"), false, false, false, 18, true, CustomizationType.POUR_OVER);
        // All-Day Breakfast & Toasts (5)
        add(m, c5, "Akuri Scramble on Sourdough", "akuri-scramble-on-sourdough", "Soft-scrambled Parsi-style eggs folded with green chillies, coriander, and warm toasted sourdough.", "Warm cumin, butter, fresh herb", "Farm-fresh eggs & local levain", "420", "akuri-sourdough", List.of("EGG"), false, true, true, 26, true, CustomizationType.FOOD);
        add(m, c5, "Turkish Eggs (Çılbır)", "turkish-eggs-cilbir", "Two poached eggs resting over whipped garlic dill yoghurt, finished with Aleppo chilli butter.", "Tangy yoghurt, smoked chilli, dill", "Served with blistered sourdough", "450", "turkish-eggs", List.of("EGG"), false, true, true, 20, true, CustomizationType.FOOD);
        add(m, c5, "Classic Shakshuka", "classic-shakshuka", "Cast-iron skillet of slow-simmered roasted tomato, bell pepper, cumin, feta, and baked eggs.", "Smoky tomato, paprika, creamy feta", "All-day skillet", "460", "shakshuka", List.of("EGG"), false, true, false, 18, true, CustomizationType.FOOD);
        add(m, c5, "Java Eggs Benedict", "java-eggs-benedict", "Poached eggs on house brioche with sautéed mushrooms or bacon and silky hollandaise.", "Velvety citrus butter, savory brioche", "Weekend favorite", "490", "eggs-benedict", List.of("EGG"), false, true, false, 14, true, CustomizationType.FOOD);
        add(m, c5, "Chilli Cheese Sourdough Toast", "chilli-cheese-sourdough-toast", "Aged cheddar, blistered green chilli, charred corn, and scallion butter broiled to a golden crust.", "Melted cheddar, gentle heat, crisp crumb", "Worli bakery levain", "340", "chilli-cheese-toast", List.of("VEG"), false, true, false, 30, true, CustomizationType.FOOD);
        // Grain Bowls & Plates (4)
        add(m, c6, "Mediterranean Falafel Bowl", "mediterranean-falafel-bowl", "Herb falafel, lemon hummus, charred zucchini, pickled onions, feta, and herbed quinoa.", "Tahini, lemon zest, crisp herbs", "Seasonal local produce", "480", "mediterranean-bowl", List.of("VEG"), false, true, true, 22, true, CustomizationType.FOOD);
        add(m, c6, "Chicken Makhani Rice Bowl", "chicken-makhani-rice-bowl", "Chargrilled chicken thighs in velvet tomato-butter gravy over fragrant jeera basmati and kachumber.", "Kasuri methi, smoky char, rich butter", "Mumbai comfort bowl", "520", "chicken-makhani-bowl", List.of("NON_VEG"), false, true, false, 19, true, CustomizationType.FOOD);
        add(m, c6, "Asian Peanut Crunch Bowl", "asian-peanut-crunch-bowl", "Glazed tofu, sesame soba, red cabbage, edamame, crispy shallots, and ginger peanut dressing.", "Toasted sesame, lime, roasted peanut", "Plant-based kitchen", "470", "asian-peanut-bowl", List.of("VEGAN"), false, true, false, 20, true, CustomizationType.FOOD);
        add(m, c6, "Peri Peri Paneer Wrap", "peri-peri-paneer-wrap", "Smoky peri peri cottage cheese, charred peppers, mint slaw, and lime crema toasted in tortilla.", "Smoky chilli, cooling mint, crisp wrap", "Handheld favorite", "380", "peri-paneer-wrap", List.of("VEG"), false, true, false, 25, true, CustomizationType.FOOD);
        // Bakery & Desserts (4)
        add(m, c7, "Brown Butter Sea-Salt Brownie", "brown-butter-sea-salt-brownie", "Fudgy 70% dark chocolate brownie baked with nutty brown butter and finished with sea-salt flakes.", "Deep fudge, browned butter, salt flake", "Small-batch oven", "240", "brown-butter-brownie", List.of("EGG", "VEG"), false, true, true, 28, true, CustomizationType.DESSERT);
        add(m, c7, "Burnt Basque Cheesecake", "burnt-basque-cheesecake", "Caramelized blistered top opening to a custard-soft vanilla cream cheese center.", "Burnt sugar, rich cream, vanilla", "Baked fresh each morning", "360", "basque-cheesecake", List.of("EGG", "VEG"), false, true, true, 7, true, CustomizationType.DESSERT);
        add(m, c7, "Butter Croissant", "butter-croissant", "27-layer laminated sourdough croissant baked golden with cultured French-style butter.", "Crisp honeycomb layers, cultured butter", "Morning viennoiserie", "210", "butter-croissant", List.of("VEG"), false, true, false, 16, false, CustomizationType.DESSERT);
        add(m, c7, "Espresso Tiramisu", "espresso-tiramisu", "House ladyfingers soaked in Kova espresso layered with mascarpone zabaglione and cocoa.", "Bold espresso, silky mascarpone", "Chilled dessert cup", "350", "espresso-tiramisu", List.of("EGG", "VEG"), true, false, false, 6, true, CustomizationType.DESSERT);
        // Matcha, Teas & Smoothies (5)
        add(m, c8, "Uji Ceremonial Matcha Latte", "uji-ceremonial-matcha-latte", "First-harvest Kyoto green tea hand-whisked with bamboo chasen into silky steamed milk.", "Sweet umami, soft grass, creamy finish", "Uji, Kyoto", "320", "uji-matcha", List.of("VEG"), false, false, true, 30, true, CustomizationType.COFFEE);
        add(m, c8, "Iced Strawberry Matcha Cloud", "iced-strawberry-matcha-cloud", "Macerated Mahabaleshwar strawberries layered under cold milk and emerald Uji matcha.", "Ripe berry, silky oat, bright tea", "Mahabaleshwar & Uji", "350", "strawberry-matcha", List.of("VEG"), true, false, true, 24, true, CustomizationType.COFFEE);
        add(m, c8, "Spiced Masala Chai Latte", "spiced-masala-chai-latte", "Single-estate Assam CTC simmered with crushed ginger, clove, star anise, and green cardamom.", "Warm ginger, sweet spice, bold malt", "Upper Assam", "220", "masala-chai", List.of("VEG"), false, false, false, 45, true, CustomizationType.COFFEE);
        add(m, c8, "Kashmiri Kahwa Infusion", "kashmiri-kahwa-infusion", "Soothing amber tisane steeped with Pampore saffron strands, cinnamon bark, and slivered almonds.", "Saffron floral, warm cinnamon, almond", "Pampore Valley", "240", "kashmiri-kahwa", List.of("VEGAN"), false, true, false, 32, true, CustomizationType.POUR_OVER);
        add(m, c8, "Mango Passion Berry Smoothie", "mango-passion-berry-smoothie", "Alphonso mango blended thick with passion fruit, raspberries, chia seeds, and coconut milk.", "Tropical mango, tart passion fruit", "Ratnagiri Alphonso", "310", "mango-smoothie", List.of("VEGAN"), true, true, false, 22, false, CustomizationType.DESSERT);
        // Expanded Signatures (+2)
        add(m, c2, "Vietnamese Iced Coffee", "vietnamese-iced-coffee", "Slow-dripped dark roast poured over thick sweetened condensed milk and cracked crystal ice.", "Velvet caramel, roasted cocoa, bold punch", "Coorg Dark Roast", "270", "vietnamese-iced", List.of("VEG"), true, false, true, 42, true, CustomizationType.COFFEE);
        add(m, c2, "Biscoff Cookie Butter Latte", "biscoff-cookie-butter-latte", "Double espresso whisked with caramelized lotus biscuit butter, milk, and spiced crumb rim.", "Caramel biscuit, cinnamon, velvety espresso", "Kova House Blend", "330", "biscoff-latte", List.of("VEG"), false, false, false, 28, true, CustomizationType.COFFEE);
        // Expanded Cold Brew (+1)
        add(m, c3, "Yuzu Honey Cold Brew", "yuzu-honey-cold-brew", "Sparkling Japanese yuzu juice and wildflower honey lifted over bright 18-hour cold brew.", "Zesty yuzu, floral honey, crisp roast", "Ratnagiri Estate", "300", "yuzu-honey-cold-brew", List.of("VEG"), true, false, false, 26, true, CustomizationType.COFFEE);
        // Expanded Breakfast (+1)
        add(m, c5, "Smashed Avocado & Poached Egg Toast", "smashed-avocado-poached-egg-toast", "Chunky lime avocado, dukkah crunch, cherry tomatoes, microgreens, and soft poached egg on levain.", "Creamy avocado, citrus dukkah, toasted sourdough", "Worli morning kitchen", "440", "avocado-poached-toast", List.of("EGG"), false, true, true, 24, true, CustomizationType.FOOD);
        // Expanded Bowls & Plates (+2)
        add(m, c6, "Mexican Fajita Burrito Bowl", "mexican-fajita-burrito-bowl", "Chipotle peppers, charred sweet corn, black beans, guacamole, lime cilantro rice, and crisp nachos.", "Smoky chipotle, bright lime, creamy avo", "All-day kitchen", "490", "fajita-bowl", List.of("VEG"), false, true, false, 20, true, CustomizationType.FOOD);
        add(m, c6, "Truffle Mushroom Sourdough Melt", "truffle-mushroom-sourdough-melt", "Thyme-roasted cremini mushrooms, caramelized onions, aged gruyere, and black truffle butter pressed golden.", "Earthy truffle, nutty cheese, crisp levain", "Hot panini press", "430", "truffle-mushroom-melt", List.of("VEG"), false, true, false, 18, true, CustomizationType.FOOD);
        // Expanded Bakery & Desserts (+1)
        add(m, c7, "Pistachio Rose Tres Leches", "pistachio-rose-tres-leches", "Cardamom sponge soaked in three milks, crowned with rose mascarpone whip and roasted Iranian pistachios.", "Floral rose, sweet pistachio, airy sponge", "Chilled patisserie", "380", "pistachio-tres-leches", List.of("EGG", "VEG"), true, true, true, 12, true, CustomizationType.DESSERT);

        // Promos
        promoRepo.save(makePromo("FIRSTBREW", "20% off your first order (up to ₹200)", DiscountType.PERCENTAGE, "20", "0", "200", true, 14));
        promoRepo.save(makePromo("WORLI15", "15% off orders above ₹400 (up to ₹150)", DiscountType.PERCENTAGE, "15", "400", "150", false, 29));
        promoRepo.save(makePromo("MORNING50", "Flat ₹50 off orders above ₹250", DiscountType.FIXED, "50", "250", "50", false, 41));

        // Loyalty rewards
        rewardRepo.saveAll(List.of(
            new RewardItem("FREE-ESPRESSO", "Complimentary Espresso or Americano", "Single or double house shot poured fresh at Worli bar.", 120),
            new RewardItem("PASTRY-TREAT", "Artisan Bakery Pairing", "Redeem for one Butter Croissant or Brown Butter Brownie.", 200),
            new RewardItem("POUROVER-FLIGHT", "Single-Origin Pour-Over Flight", "Side-by-side tasting of two Indian estate lots.", 350),
            new RewardItem("KOVA-BAG-250", "250g Whole Bean Roaster Bag", "Take home our seasonal Chikmagalur or Ratnagiri lot.", 550)
        ));

        // Public portfolio deployments must never create the documented demo accounts.
        if (props.getSeed().isCatalogOnly()) return;

        // Users
        User admin = makeUser("Arjun Mehta", "admin@kovaroasters.in", "+91 98201 11223", "Admin@123", Role.ADMIN);
        User barista = makeUser("Kabir Rao", "barista@kovaroasters.in", "+91 98209 77881", "Barista@123", Role.BARISTA);
        User maya = makeUser("Maya Deshmukh", "maya@kovaroasters.in", "+91 98204 55678", "Maya@123", Role.USER);
        User rohan = makeUser("Rohan Kulkarni", "rohan@example.com", "+91 98192 33445", "User@123", Role.USER);
        userRepo.saveAll(List.of(admin, barista, maya, rohan));

        // Dynamic date-relative orders across last 7 days so analytics charts stay lively
        int year = Year.now().getValue();
        seedOrder(year, 1001, maya, OrderType.DINE_IN, "T2", OrderStatus.COMPLETED, 6, m, Map.of("sea-salt-mocha", 1, "akuri-scramble-on-sourdough", 1, "brown-butter-sea-salt-brownie", 1));
        seedOrder(year, 1002, rohan, OrderType.PICKUP, null, OrderStatus.COMPLETED, 6, m, Map.of("citrus-cold-brew", 2, "chilli-cheese-sourdough-toast", 1));
        seedOrder(year, 1003, maya, OrderType.DELIVERY, null, OrderStatus.COMPLETED, 5, m, Map.of("origami-pour-over", 1, "mediterranean-falafel-bowl", 1));
        seedOrder(year, 1004, rohan, OrderType.DINE_IN, "T7", OrderStatus.COMPLETED, 5, m, Map.of("silky-flat-white", 2, "burnt-basque-cheesecake", 1));
        seedOrder(year, 1005, maya, OrderType.PICKUP, null, OrderStatus.COMPLETED, 4, m, Map.of("spiced-jaggery-latte", 2, "butter-croissant", 2));
        seedOrder(year, 1006, rohan, OrderType.DINE_IN, "T4", OrderStatus.COMPLETED, 4, m, Map.of("turkish-eggs-cilbir", 1, "citrus-cold-brew", 1, "espresso-tiramisu", 1));
        seedOrder(year, 1007, maya, OrderType.DELIVERY, null, OrderStatus.COMPLETED, 3, m, Map.of("chicken-makhani-rice-bowl", 1, "sweet-cream-cold-brew", 2));
        seedOrder(year, 1008, rohan, OrderType.PICKUP, null, OrderStatus.COMPLETED, 3, m, Map.of("sea-salt-mocha", 2, "brown-butter-sea-salt-brownie", 2));
        seedOrder(year, 1009, maya, OrderType.DINE_IN, "T1", OrderStatus.COMPLETED, 2, m, Map.of("chemex-carafe", 1, "classic-shakshuka", 1));
        seedOrder(year, 1010, rohan, OrderType.DELIVERY, null, OrderStatus.COMPLETED, 2, m, Map.of("asian-peanut-crunch-bowl", 2, "elderflower-tonic-cold-brew", 1));
        seedOrder(year, 1011, maya, OrderType.PICKUP, null, OrderStatus.COMPLETED, 1, m, Map.of("silky-flat-white", 1, "akuri-scramble-on-sourdough", 1, "brown-butter-sea-salt-brownie", 1));
        seedOrder(year, 1012, rohan, OrderType.DINE_IN, "T5", OrderStatus.COMPLETED, 1, m, Map.of("sea-salt-mocha", 1, "peri-peri-paneer-wrap", 2));
        seedOrder(year, 1013, maya, OrderType.PICKUP, null, OrderStatus.PREPARING, 0, m, Map.of("citrus-cold-brew", 1, "mediterranean-falafel-bowl", 1));
        seedOrder(year, 1014, rohan, OrderType.DINE_IN, "T3", OrderStatus.PLACED, 0, m, Map.of("origami-pour-over", 1, "burnt-basque-cheesecake", 1));
        seedOrder(year, 1015, maya, OrderType.DELIVERY, null, OrderStatus.READY, 0, m, Map.of("spiced-jaggery-latte", 2, "turkish-eggs-cilbir", 1));

        // Reviews (backed by completed orders for Verified Order badge)
        addReview(m.get("sea-salt-mocha"), maya, 5, "That hint of flaky sea salt balances the dark cocoa perfectly. My daily Worli ritual.");
        addReview(m.get("citrus-cold-brew"), rohan, 5, "Crisp, bright, and genuinely refreshing in Mumbai humidity. Best citrus cold brew in town.");
        addReview(m.get("origami-pour-over"), maya, 5, "Delicate floral cup — you can actually taste the peach notes as it cools.");
        addReview(m.get("akuri-scramble-on-sourdough"), maya, 5, "Soft, warmly spiced Akuri on properly blistered sourdough. Pairs brilliantly with a Flat White.");
        addReview(m.get("brown-butter-sea-salt-brownie"), rohan, 5, "Nutty brown butter edge with a molten fudgy center. Always grab one with espresso.");
        addReview(m.get("mediterranean-falafel-bowl"), maya, 4, "Super generous hummus and vibrant pickled veg. Great post-walk lunch.");
        addReview(m.get("silky-flat-white"), rohan, 5, "Consistently silky microfoam and sweet caramel espresso balance.");
        addReview(m.get("burnt-basque-cheesecake"), rohan, 5, "Caramelized crust and custard-soft inside — worth coming before it sells out.");
        addReview(m.get("turkish-eggs-cilbir"), rohan, 4, "Smoky Aleppo butter with whipped garlicky yoghurt — deeply comforting.");

        // Favorites for Maya
        favoriteRepo.saveAll(List.of(
            new Favorite(maya, m.get("sea-salt-mocha")),
            new Favorite(maya, m.get("citrus-cold-brew")),
            new Favorite(maya, m.get("akuri-scramble-on-sourdough")),
            new Favorite(maya, m.get("brown-butter-sea-salt-brownie"))
        ));

        // Reservations
        Reservation r1 = new Reservation();
        r1.setReservationCode("RSV-4102"); r1.setUser(maya); r1.setGuestName(maya.getName());
        r1.setGuestPhone(maya.getPhone()); r1.setReservationDate(LocalDate.now().plusDays(1));
        r1.setTimeSlot(LocalTime.of(9, 30)); r1.setPartySize(2);
        r1.setSeatingZone(SeatingZone.WINDOW_SEAFACE); r1.setOccasion("Morning coffee");
        r1.setNotes("Corner seat if free"); r1.setStatus(ReservationStatus.CONFIRMED);
        reservationRepo.save(r1);

        Reservation r2 = new Reservation();
        r2.setReservationCode("RSV-4108"); r2.setUser(rohan); r2.setGuestName(rohan.getName());
        r2.setGuestPhone(rohan.getPhone()); r2.setReservationDate(LocalDate.now().plusDays(2));
        r2.setTimeSlot(LocalTime.of(18, 0)); r2.setPartySize(4);
        r2.setSeatingZone(SeatingZone.GARDEN_COURTYARD); r2.setOccasion("Catch-up");
        r2.setStatus(ReservationStatus.PENDING);
        reservationRepo.save(r2);

        // V2 Inventory items (including 2 intentionally low-stock alerts)
        inventoryRepo.saveAll(List.of(
            new InventoryItem("BEAN-CHIK", "Chikmagalur Washed Beans", "kg", new BigDecimal("18.50"), new BigDecimal("6.00")),
            new InventoryItem("BEAN-RATN", "Ratnagiri Natural Single-Origin", "kg", new BigDecimal("4.20"), new BigDecimal("5.00")),
            new InventoryItem("MILK-WHOLE", "Farm Whole Milk", "L", new BigDecimal("42.00"), new BigDecimal("15.00")),
            new InventoryItem("MILK-OAT", "Barista Oat Milk", "L", new BigDecimal("7.50"), new BigDecimal("10.00")),
            new InventoryItem("CACAO-70", "Idukki 70% Dark Chocolate", "kg", new BigDecimal("8.00"), new BigDecimal("3.00")),
            new InventoryItem("SYRUP-JAG", "Organic Palm Jaggery Syrup", "L", new BigDecimal("6.20"), new BigDecimal("2.50")),
            new InventoryItem("MATCHA-UJI", "Ceremonial Uji Matcha Tin", "g", new BigDecimal("850.00"), new BigDecimal("250.00")),
            new InventoryItem("SUGAR-ORG", "Unrefined Cane Sugar", "kg", new BigDecimal("14.00"), new BigDecimal("4.00")),
            new InventoryItem("CUPS-12OZ", "Compostable 12oz Hot Cups", "pcs", new BigDecimal("620.00"), new BigDecimal("150.00")),
            new InventoryItem("PASTRY-BOX", "Kraft Bakery Boxes", "pcs", new BigDecimal("210.00"), new BigDecimal("60.00"))
        ));

        loyaltyTxRepo.saveAll(List.of(
            new LoyaltyTransaction(maya, 140, "EARN", "ORDER-KV-" + year + "-1001", "Earned from order KV-" + year + "-1001"),
            new LoyaltyTransaction(maya, 120, "EARN", "ORDER-KV-" + year + "-1003", "Earned from order KV-" + year + "-1003"),
            new LoyaltyTransaction(maya, 160, "EARN", "ORDER-KV-" + year + "-1009", "Earned from order KV-" + year + "-1009"),
            new LoyaltyTransaction(maya, -120, "REDEEM", "KOVA-SEED-001", "Redeemed: Complimentary Espresso (Voucher KOVA-SEED-001)"),
            new LoyaltyTransaction(maya, 180, "EARN", "WELCOME-BONUS", "Kova Reserve founding member bonus")
        ));

        // V2 Saved Address, Notification & Audit Log
        addressRepo.save(new SavedAddress(maya, "Home", "Flat 12B, Sea Breeze Towers, Worli Seaface, Mumbai 400018", "Opposite Worli Dairy"));
        notificationRepo.save(new Notification(maya.getId(), "Welcome to Kova Reserve", "You have 480 Kova Beans ready to redeem (Silver Roast tier).", "IN_APP"));
        auditRepo.save(new AuditLog(admin.getEmail(), "SYSTEM_SEED", "v2-demo", "Seeded V2 demo inventory, loyalty rewards, and barista role."));

        log.info("Seeded {} menu items across 8 categories (plus V2 inventory, loyalty & barista account).", m.size());
    }

    private void add(Map<String, MenuItem> map, Category cat, String name, String slug,
                     String desc, String notes, String origin, String price, String photoId,
                     List<String> tags, boolean iced, boolean decaf, boolean bestseller,
                     int stock, boolean customizable, CustomizationType type) {
        MenuItem item = new MenuItem();
        item.setCategory(cat);
        item.setName(name);
        item.setSlug(slug);
        item.setDescription(desc);
        item.setTastingNotes(notes);
        item.setOrigin(origin);
        item.setPrice(CustomizationPricingService.money(price));
        item.setImageUrl(photoId.startsWith("/") ? photoId : "/images/" + photoId + ".webp");
        item.setDietaryTags(new ArrayList<>(tags));
        item.setIced(iced);
        item.setCaffeineFree(decaf);
        item.setBestseller(bestseller);
        item.setAvailable(true);
        item.setStockQuantity(stock);
        item.setCustomizable(customizable);
        item.setCustomizationType(type);
        map.put(slug, menuRepo.save(item));
    }

    private User makeUser(String name, String email, String phone, String rawPw, Role role) {
        User u = new User();
        u.setName(name); u.setEmail(email); u.setPhone(phone);
        u.setPasswordHash(passwordEncoder.encode(rawPw));
        u.setRole(role); u.setEnabled(true);
        return u;
    }

    private PromoCode makePromo(String code, String desc, DiscountType type, String value,
                                String min, String max, boolean firstOnly, int used) {
        PromoCode p = new PromoCode();
        p.setCode(code); p.setDescription(desc); p.setDiscountType(type);
        p.setDiscountValue(CustomizationPricingService.money(value));
        p.setMinOrderAmount(CustomizationPricingService.money(min));
        p.setMaxDiscountAmount(CustomizationPricingService.money(max));
        p.setFirstOrderOnly(firstOnly); p.setActive(true);
        p.setExpiresAt(LocalDate.now().plusDays(150));
        p.setUsageLimit(500); p.setTimesUsed(props.getSeed().isCatalogOnly() ? 0 : used);
        return p;
    }

    private void seedOrder(int year, int num, User user, OrderType type, String table,
                           OrderStatus status, int daysAgo, Map<String, MenuItem> menu, Map<String, Integer> lines) {
        Order o = new Order();
        o.setOrderNumber("KV-" + year + "-" + num);
        o.setUser(user);
        o.setOrderType(type);
        o.setTableNumber(table);
        o.setPickupTime(type == OrderType.PICKUP ? "11:30 AM" : null);
        o.setDeliveryAddress(type == OrderType.DELIVERY ? "Flat 12B, Sea Breeze Towers, Worli, Mumbai" : null);
        o.setPaymentMethod(num % 3 == 0 ? PaymentMethod.UPI : num % 3 == 1 ? PaymentMethod.CARD : PaymentMethod.PAY_AT_COUNTER);
        o.setPaymentStatus(o.getPaymentMethod() == PaymentMethod.PAY_AT_COUNTER ? PaymentStatus.PAY_AT_COUNTER : PaymentStatus.SIMULATED_PAID);
        o.setStatus(status);

        BigDecimal subtotal = BigDecimal.ZERO;
        for (Map.Entry<String, Integer> e : lines.entrySet()) {
            MenuItem mi = menu.get(e.getKey());
            int qty = e.getValue();
            BigDecimal lineTotal = CustomizationPricingService.money(mi.getPrice().multiply(BigDecimal.valueOf(qty)));
            subtotal = subtotal.add(lineTotal);
            OrderItem oi = new OrderItem();
            oi.setMenuItem(mi);
            oi.setItemNameSnapshot(mi.getName());
            oi.setItemImageSnapshot(mi.getImageUrl());
            oi.setCategoryNameSnapshot(mi.getCategory().getName());
            oi.setSelectedOptionsSummary(mi.getCustomizationType() == CustomizationType.COFFEE ? "Regular" : "");
            oi.setUnitPrice(mi.getPrice());
            oi.setQuantity(qty);
            oi.setLineTotal(lineTotal);
            o.addItem(oi);
        }
        BigDecimal tax = CustomizationPricingService.money(subtotal.multiply(CustomizationPricingService.GST_RATE));
        BigDecimal del = (type == OrderType.DELIVERY && subtotal.compareTo(CustomizationPricingService.FREE_DELIVERY_THRESHOLD) < 0)
            ? CustomizationPricingService.DELIVERY_FEE : CustomizationPricingService.money("0");
        o.setSubtotal(CustomizationPricingService.money(subtotal));
        o.setDiscountAmount(CustomizationPricingService.money("0"));
        o.setTaxAmount(tax);
        o.setDeliveryFee(del);
        o.setTotalAmount(CustomizationPricingService.money(subtotal.add(tax).add(del)));

        Order saved = orderRepo.saveAndFlush(o);
        Instant backdated = LocalDate.now().minusDays(daysAgo)
            .atTime(9 + (num % 9), (num * 13) % 50)
            .atZone(ZoneId.systemDefault())
            .toInstant();
        jdbcTemplate.update("UPDATE orders SET created_at = ?, updated_at = ? WHERE id = ?",
            java.sql.Timestamp.from(backdated), java.sql.Timestamp.from(backdated), saved.getId());
    }

    private void addReview(MenuItem mi, User u, int rating, String comment) {
        Review r = new Review();
        r.setMenuItem(mi); r.setUser(u); r.setRating(rating); r.setComment(comment);
        reviewRepo.save(r);
        reviewService.recomputeRating(mi);
    }
}
