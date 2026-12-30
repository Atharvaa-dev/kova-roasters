package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.dto.V2Dtos.CafeTableDto;
import com.kovaroasters.cafe.entity.enums.SeatingZone;
import com.kovaroasters.cafe.exception.ApiExceptions.BadRequestException;
import java.util.List;
import java.util.regex.Pattern;

public final class CafeTables {
    private CafeTables() {}

    public static final List<CafeTableDto> ALL = List.of(
        new CafeTableDto("T1", "Window 1", "WINDOW_SEAFACE", 2, "Worli Seaface Window", "/menu?table=T1"),
        new CafeTableDto("T2", "Window 2", "WINDOW_SEAFACE", 2, "Corner Window Seat", "/menu?table=T2"),
        new CafeTableDto("T3", "Window 3", "WINDOW_SEAFACE", 4, "Sunlit Window Booth", "/menu?table=T3"),
        new CafeTableDto("T4", "Brew Bar A", "COFFEE_BAR", 2, "Espresso Bar Counter", "/menu?table=T4"),
        new CafeTableDto("T5", "Booth 1", "QUIET_BOOTH", 4, "Quiet Booth Seating", "/menu?table=T5"),
        new CafeTableDto("T6", "Booth 2", "QUIET_BOOTH", 6, "Communal Oak Booth", "/menu?table=T6"),
        new CafeTableDto("T7", "Patio 1", "GARDEN_COURTYARD", 4, "Shaded Banyan Courtyard", "/menu?table=T7"),
        new CafeTableDto("T8", "Patio 2", "GARDEN_COURTYARD", 6, "Garden Lantern Patio", "/menu?table=T8")
    );

    private static final Pattern LEGACY_TABLE = Pattern.compile("^Preferred table: (T[1-8]) [(]");

    static String requestedTable(String code, String notes, SeatingZone zone, int partySize) {
        if (code == null && notes != null) {
            var legacy = LEGACY_TABLE.matcher(notes.trim());
            if (legacy.find()) code = legacy.group(1);
        }
        if (code == null) return null;
        for (CafeTableDto table : ALL) {
            if (!table.id().equals(code)) continue;
            if (!table.seatingZone().equals(zone.name()) || partySize > table.capacity()) {
                throw new BadRequestException("Choose a table that fits your group and seating zone.");
            }
            return code;
        }
        throw new BadRequestException("Unknown café table.");
    }
}
