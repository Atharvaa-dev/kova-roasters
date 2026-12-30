package com.kovaroasters.cafe.repository;

import com.kovaroasters.cafe.entity.Category;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import com.kovaroasters.cafe.dto.CafeDtos.CategoryDto;

public interface CategoryRepository extends JpaRepository<Category, Long> {
    @Query("""
        select new com.kovaroasters.cafe.dto.CafeDtos$CategoryDto(
            c.id, c.name, c.slug, c.description, c.displayOrder, count(m.id))
        from Category c left join MenuItem m on m.category = c
        group by c.id, c.name, c.slug, c.description, c.displayOrder
        order by c.displayOrder, c.id
        """)
    List<CategoryDto> withItemCounts();
    Optional<Category> findBySlug(String slug);
}
