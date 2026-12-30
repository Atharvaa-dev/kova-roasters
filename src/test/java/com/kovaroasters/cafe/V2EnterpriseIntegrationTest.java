package com.kovaroasters.cafe;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.kovaroasters.cafe.service.RazorpayService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("demo")
class V2EnterpriseIntegrationTest {

    @Autowired
    private MockMvc mvc;

    private String loginAs(String email, String password) throws Exception {
        MvcResult res = mvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
            .andExpect(status().isOk())
            .andReturn();
        String body = res.getResponse().getContentAsString();
        int start = body.indexOf("\"token\":\"") + 9;
        int end = body.indexOf('"', start);
        return body.substring(start, end);
    }

    @Test
    void securityHeadersAreApplied() throws Exception {
        mvc.perform(get("/api/v1/health"))
            .andExpect(status().isOk())
            .andExpect(header().string("X-Content-Type-Options", "nosniff"))
            .andExpect(header().string("Referrer-Policy", "strict-origin-when-cross-origin"))
            .andExpect(header().exists("Content-Security-Policy"));
    }

    @Test
    void publicTablesAndNewsletterEndpointsWork() throws Exception {
        mvc.perform(get("/api/v1/tables"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(8)))
            .andExpect(jsonPath("$[0].id", is("T1")));

        mvc.perform(post("/api/v1/newsletter")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"v2test@kovaroasters.in\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.ok", is(true)));

        // Duplicate subscribe stays idempotent
        mvc.perform(post("/api/v1/newsletter")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"v2test@kovaroasters.in\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.ok", is(true)));
    }

    @Test
    void paymentStatusReportsDemoHonestlyWhenUnconfigured() throws Exception {
        mvc.perform(get("/api/v1/payments/status"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.configured", is(false)))
            .andExpect(jsonPath("$.mode", is("DEMO")));

        String sig = RazorpayService.hmacSha256Hex("order_123|pay_456", "test_secret");
        assertEquals(64, sig.length());
        assertNotEquals(sig, RazorpayService.hmacSha256Hex("order_123|pay_789", "test_secret"));
    }

    @Test
    void kitchenEndpointEnforcesStaffRbac() throws Exception {
        String userToken = loginAs("rohan@example.com", "User@123");
        mvc.perform(get("/api/v1/kitchen/orders").header("Authorization", "Bearer " + userToken))
            .andExpect(status().isForbidden());

        String baristaToken = loginAs("barista@kovaroasters.in", "Barista@123");
        mvc.perform(get("/api/v1/kitchen/orders").header("Authorization", "Bearer " + baristaToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", isA(java.util.List.class)));
    }

    @Test
    void loyaltySummaryAndRedeemWorkForCustomer() throws Exception {
        String mayaToken = loginAs("maya@kovaroasters.in", "Maya@123");
        MvcResult summaryRes = mvc.perform(get("/api/v1/loyalty/me")
                .header("Authorization", "Bearer " + mayaToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.balance", greaterThanOrEqualTo(120)))
            .andExpect(jsonPath("$.rewards", hasSize(greaterThanOrEqualTo(1))))
            .andReturn();

        String body = summaryRes.getResponse().getContentAsString();
        assertTrue(body.contains("Silver Roast") || body.contains("Gold Espresso"));
        // Redeem first reward (id=1, 120 pts)
        mvc.perform(post("/api/v1/loyalty/redeem/1")
                .header("Authorization", "Bearer " + mayaToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.voucherCode", startsWith("KOVA-")));
    }

    @Test
    void adminInventoryRejectsNegativeStockAndExportsCsvAndAuditLogs() throws Exception {
        String adminToken = loginAs("admin@kovaroasters.in", "Admin@123");

        mvc.perform(get("/api/v1/admin/inventory").header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(8))));

        // Negative stock adjustment beyond available stock must fail with 409
        mvc.perform(patch("/api/v1/admin/inventory/1")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"delta\":-99999,\"reason\":\"Overflow test\"}"))
            .andExpect(status().isConflict());

        // Export CSV report
        mvc.perform(get("/api/v1/admin/reports/sales.csv")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(content().contentTypeCompatibleWith("text/csv"))
            .andExpect(content().string(containsString("OrderNumber,Date,Customer")));

        // Integration status endpoint
        mvc.perform(get("/api/v1/admin/settings/status")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.razorpayConfigured", is(false)))
            .andExpect(jsonPath("$.smtpConfigured", is(false)));

        // Audit logs recorded
        mvc.perform(get("/api/v1/admin/audit-logs")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(2))));
    }

    @Test
    void forgotPasswordReportsEmailNotConfiguredHonestly() throws Exception {
        mvc.perform(post("/api/v1/auth/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"maya@kovaroasters.in\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.channel", is("EMAIL_NOT_CONFIGURED")));
    }

    @Test
    void notificationsAndSavedAddressesWork() throws Exception {
        String mayaToken = loginAs("maya@kovaroasters.in", "Maya@123");
        mvc.perform(get("/api/v1/notifications").header("Authorization", "Bearer " + mayaToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items", hasSize(greaterThanOrEqualTo(1))));

        mvc.perform(post("/api/v1/account/addresses")
                .header("Authorization", "Bearer " + mayaToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"label\":\"Studio\",\"addressLine\":\"Lower Parel, Mumbai 400013\",\"landmark\":\"Near Phoenix\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.label", is("Studio")));
    }
}
