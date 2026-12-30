package com.kovaroasters.cafe;

import com.kovaroasters.cafe.config.AppProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(AppProperties.class)
public class KovaRoastersApplication {

    public static void main(String[] args) {
        SpringApplication.run(KovaRoastersApplication.class, args);
    }
}
