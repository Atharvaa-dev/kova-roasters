package com.kovaroasters.cafe.entity;

import com.kovaroasters.cafe.entity.enums.CustomizationType;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "menu_items")
public class MenuItem extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @Column(nullable = false, length = 140)
    private String name;

    @Column(nullable = false, unique = true, length = 160)
    private String slug;

    @Column(length = 600)
    private String description = "";

    @Column(length = 255)
    private String tastingNotes = "";

    @Column(length = 200)
    private String origin = "";

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal price = BigDecimal.ZERO;

    @Column(length = 500)
    private String imageUrl = "";

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "menu_item_dietary_tags", joinColumns = @JoinColumn(name = "menu_item_id"))
    @Column(name = "tag", length = 30)
    private List<String> dietaryTags = new ArrayList<>();

    @Column(nullable = false)
    private boolean iced = false;

    @Column(nullable = false)
    private boolean caffeineFree = false;

    @Column(nullable = false)
    private boolean bestseller = false;

    @Column(nullable = false)
    private boolean available = true;

    @Column(nullable = false)
    private int stockQuantity = 20;

    @Column(nullable = false, precision = 3, scale = 2)
    private BigDecimal averageRating = BigDecimal.ZERO;

    @Column(nullable = false)
    private int reviewCount = 0;

    @Column(nullable = false)
    private boolean customizable = true;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private CustomizationType customizationType = CustomizationType.COFFEE;

    @Version
    private Long version;

    public MenuItem() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Category getCategory() { return category; }
    public void setCategory(Category category) { this.category = category; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getTastingNotes() { return tastingNotes; }
    public void setTastingNotes(String tastingNotes) { this.tastingNotes = tastingNotes; }
    public String getOrigin() { return origin; }
    public void setOrigin(String origin) { this.origin = origin; }
    public BigDecimal getPrice() { return price; }
    public void setPrice(BigDecimal price) { this.price = price; }
    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
    public List<String> getDietaryTags() { return dietaryTags; }
    public void setDietaryTags(List<String> dietaryTags) { this.dietaryTags = dietaryTags; }
    public boolean isIced() { return iced; }
    public void setIced(boolean iced) { this.iced = iced; }
    public boolean isCaffeineFree() { return caffeineFree; }
    public void setCaffeineFree(boolean caffeineFree) { this.caffeineFree = caffeineFree; }
    public boolean isBestseller() { return bestseller; }
    public void setBestseller(boolean bestseller) { this.bestseller = bestseller; }
    public boolean isAvailable() { return available; }
    public void setAvailable(boolean available) { this.available = available; }
    public int getStockQuantity() { return stockQuantity; }
    public void setStockQuantity(int stockQuantity) { this.stockQuantity = stockQuantity; }
    public BigDecimal getAverageRating() { return averageRating; }
    public void setAverageRating(BigDecimal averageRating) { this.averageRating = averageRating; }
    public int getReviewCount() { return reviewCount; }
    public void setReviewCount(int reviewCount) { this.reviewCount = reviewCount; }
    public boolean isCustomizable() { return customizable; }
    public void setCustomizable(boolean customizable) { this.customizable = customizable; }
    public CustomizationType getCustomizationType() { return customizationType; }
    public void setCustomizationType(CustomizationType customizationType) { this.customizationType = customizationType; }
}
