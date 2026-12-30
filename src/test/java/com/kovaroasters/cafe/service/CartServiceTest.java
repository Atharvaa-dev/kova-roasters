package com.kovaroasters.cafe.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.kovaroasters.cafe.dto.CafeDtos.AddCartItemRequest;
import com.kovaroasters.cafe.dto.CafeDtos.MergeCartRequest;
import com.kovaroasters.cafe.entity.User;
import com.kovaroasters.cafe.mapper.DtoMapper;
import com.kovaroasters.cafe.repository.CartItemRepository;
import com.kovaroasters.cafe.repository.MenuItemRepository;
import com.kovaroasters.cafe.security.CurrentUserService;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;

class CartServiceTest {
    private final MenuItemRepository menu = mock(MenuItemRepository.class);
    private final MergeCartRequest request = new MergeCartRequest(
        List.of(new AddCartItemRequest(7L, 1, null, "")));
    private CartService service;

    @BeforeEach
    void setUp() {
        var currentUser = mock(CurrentUserService.class);
        var guest = new User();
        guest.setId(3L);
        when(currentUser.requireCurrentUser()).thenReturn(guest);
        service = new CartService(mock(CartItemRepository.class), menu,
            new CustomizationPricingService(), currentUser, mock(DtoMapper.class));
    }

    @Test
    void skipsAnItemRemovedFromTheMenu() {
        when(menu.findById(7L)).thenReturn(Optional.empty());
        var response = service.mergeGuestCart(request);
        assertEquals(List.of("Menu item not found."), response.skippedMessages());
        assertTrue(response.cart().items().isEmpty());
    }

    @Test
    void databaseFailureAbortsMergeInsteadOfReportingSuccess() {
        when(menu.findById(7L)).thenThrow(new DataAccessResourceFailureException("Database unavailable"));
        assertThrows(DataAccessResourceFailureException.class, () -> service.mergeGuestCart(request));
    }
}
