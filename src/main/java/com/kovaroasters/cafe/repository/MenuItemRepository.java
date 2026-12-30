package com.kovaroasters.cafe.repository;

import com.kovaroasters.cafe.entity.MenuItem;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MenuItemRepository extends JpaRepository<MenuItem, Long> {
    @Query(value = "SELECT id FROM menu_items WHERE id = :id FOR UPDATE", nativeQuery = true)
    Long lockStock(@Param("id") Long id);

    @EntityGraph(attributePaths = {"category", "dietaryTags"})
    Optional<MenuItem> findBySlug(String slug);
    boolean existsBySlug(String slug);
    String SELECT_STAMP = """
        select new com.kovaroasters.cafe.repository.MenuStamp(
            m.id, m.version, m.updatedAt, c.id, c.slug, c.name)
        from MenuItem m join m.category c
        """;

    @Query(SELECT_STAMP + """
        where (:category = '' or lower(c.slug) = :category)
        and (:term = '' or locate(:term, lower(m.name)) > 0 or locate(:term, lower(m.description)) > 0
            or locate(:term, lower(m.tastingNotes)) > 0 or locate(:term, lower(c.name)) > 0)
        and (:dietary = '' or exists (select 1 from m.dietaryTags tag where lower(tag) = :dietary))
        and (:iced = false or m.iced = true)
        and (:bestseller = false or m.bestseller = true)
        and (:caffeineFree = false or m.caffeineFree = true)
        """)
    Page<MenuStamp> search(String category, String term, String dietary, boolean iced,
                           boolean bestseller, boolean caffeineFree, Pageable page);

    @Query(SELECT_STAMP + "where m.bestseller = true order by m.id")
    List<MenuStamp> featured();

    @Query(SELECT_STAMP + """
        where c.id <> :categoryId and m.available = true order by m.bestseller desc, m.id
        """)
    List<MenuStamp> pairings(Long categoryId, Pageable limit);

    @Query("""
        select m from MenuItem m join fetch m.category left join fetch m.dietaryTags
        where m.id in :ids
        """)
    List<MenuItem> loadDetails(List<Long> ids);

    long countByCategoryId(Long categoryId);
    long countByStockQuantityLessThanEqual(int threshold);
}
