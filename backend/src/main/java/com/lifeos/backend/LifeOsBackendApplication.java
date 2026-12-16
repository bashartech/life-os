package com.lifeos.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class LifeOsBackendApplication {
    public static void main(String[] args) {
        EnvLoader.loadIfPresent();
        SpringApplication.run(LifeOsBackendApplication.class, args);
    }
}
