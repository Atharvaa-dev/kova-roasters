package com.kovaroasters.cafe.integration;

import static org.junit.jupiter.api.Assertions.assertThrows;

import com.kovaroasters.cafe.config.AppProperties;
import com.kovaroasters.cafe.security.JwtService;
import org.junit.jupiter.api.Test;

class SpaAndProfileTest {

    @Test
    void failsFastWhenJwtSecretMissingOutsideDemoProfile() {
        AppProperties props = new AppProperties();
        props.getSecurity().setAllowEphemeralJwtSecret(false);
        props.getSecurity().setJwtSecret("");

        assertThrows(IllegalStateException.class, () -> new JwtService(props));
    }
}
