package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.dto.V2Dtos.CafeTableDto;
import com.kovaroasters.cafe.service.CafeTables;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Tables", description = "Public floor plan and seating information.")
@RestController
@RequestMapping("/api/v1/tables")
public class TableController {

    @Operation(summary = "List tables, seating zones and capacity")
    @GetMapping
    public List<CafeTableDto> listTables() {
        return CafeTables.ALL;
    }
}
