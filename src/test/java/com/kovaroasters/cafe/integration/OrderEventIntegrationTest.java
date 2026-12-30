package com.kovaroasters.cafe.integration;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;

import com.kovaroasters.cafe.controller.OrderController;
import com.kovaroasters.cafe.dto.CafeDtos.OrderDto;
import com.kovaroasters.cafe.entity.enums.OrderStatus;
import com.kovaroasters.cafe.entity.enums.PaymentStatus;
import com.kovaroasters.cafe.service.OrderEventPublisher;
import com.kovaroasters.cafe.service.OrderService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("demo")
class OrderEventIntegrationTest {
    @Autowired private OrderEventPublisher publisher;
    @Autowired private TransactionTemplate transactions;

    @Test
    void streamShowsOnlyCommittedUpdates() throws Exception {
        // Isolate the live stream from authentication, keeping the actual Spring transaction manager.
        var controller = new OrderController(mock(OrderService.class), publisher);
        var stream = MockMvcBuilders.standaloneSetup(controller).build()
            .perform(get("/api/v1/orders/KV-STREAM/stream"))
            .andExpect(request().asyncStarted()).andReturn();
        try {
            OrderDto order = mock(OrderDto.class);
            when(order.orderNumber()).thenReturn("KV-STREAM");
            when(order.status()).thenReturn(OrderStatus.CONFIRMED);
            when(order.paymentStatus()).thenReturn(PaymentStatus.PAY_AT_COUNTER);
            String connected = stream.getResponse().getContentAsString();
            assertTrue(connected.contains("connected"));
            transactions.executeWithoutResult(tx -> {
                publisher.publish(order);
                tx.setRollbackOnly();
            });
            assertEquals(connected, stream.getResponse().getContentAsString());

            transactions.executeWithoutResult(tx -> {
                publisher.publish(order);
                assertEquals(connected.length(), stream.getResponse().getContentAsByteArray().length);
            });
            String result = stream.getResponse().getContentAsString();
            assertTrue(result.contains("order-update"));
            assertTrue(result.contains("CONFIRMED"));
        } finally {
            stream.getRequest().getAsyncContext().complete();
        }
    }
}
