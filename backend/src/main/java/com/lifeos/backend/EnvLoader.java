package com.lifeos.backend;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

public final class EnvLoader {
    private EnvLoader() {}

    public static void loadIfPresent() {
        String[] candidates = {".env", "../.env", "backend/.env"};
        for (String path : candidates) {
            File file = new File(path);
            if (!file.isFile()) continue;
            try (BufferedReader br = new BufferedReader(new FileReader(file))) {
                String line;
                while ((line = br.readLine()) != null) {
                    line = line.trim();
                    if (line.isEmpty() || line.startsWith("#") || !line.contains("=")) continue;
                    int idx = line.indexOf('=');
                    String key = line.substring(0, idx).trim();
                    String value = line.substring(idx + 1).trim();
                    if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'") && value.endsWith("'"))) {
                        value = value.substring(1, value.length() - 1);
                    }
                    if (System.getenv(key) == null && System.getProperty(key) == null) {
                        System.setProperty(key, value);
                    }
                }
            } catch (Exception ignored) {
            }
            normalizeDatabaseUrl();
            return;
        }
        normalizeDatabaseUrl();
    }

    private static void normalizeDatabaseUrl() {
        String url = first("SPRING_DATASOURCE_URL", "DATABASE_URL");
        if (url == null || url.isBlank()) return;
        String raw = url.trim();
        String jdbc = raw;
        if (raw.startsWith("postgres://")) {
            jdbc = "jdbc:postgresql://" + raw.substring("postgres://".length());
        } else if (raw.startsWith("postgresql://")) {
            jdbc = "jdbc:postgresql://" + raw.substring("postgresql://".length());
        } else if (!raw.startsWith("jdbc:postgresql://")) {
            return;
        }

        try {
            URI uri = URI.create(jdbc.substring("jdbc:".length()));
            String userInfo = uri.getUserInfo();
            String host = uri.getHost();
            if (host != null) {
                int port = uri.getPort();
                String path = uri.getPath();
                String query = uri.getQuery();
                StringBuilder clean = new StringBuilder("jdbc:postgresql://").append(host);
                if (port != -1) clean.append(":").append(port);
                if (path != null) clean.append(path);
                if (query != null && !query.isBlank()) clean.append("?").append(query);
                jdbc = clean.toString();
            }
            if (userInfo != null && userInfo.contains(":") && host != null) {
                String[] parts = userInfo.split(":", 2);
                if (System.getProperty("SPRING_DATASOURCE_USERNAME") == null && System.getenv("SPRING_DATASOURCE_USERNAME") == null
                        && System.getProperty("DATABASE_USERNAME") == null && System.getenv("DATABASE_USERNAME") == null) {
                    System.setProperty("SPRING_DATASOURCE_USERNAME", decode(parts[0]));
                }
                if (System.getProperty("SPRING_DATASOURCE_PASSWORD") == null && System.getenv("SPRING_DATASOURCE_PASSWORD") == null
                        && System.getProperty("DATABASE_PASSWORD") == null && System.getenv("DATABASE_PASSWORD") == null) {
                    System.setProperty("SPRING_DATASOURCE_PASSWORD", decode(parts[1]));
                }
            }
        } catch (Exception ignored) {
        }

        System.setProperty("SPRING_DATASOURCE_URL", jdbc);
        System.setProperty("DATABASE_URL", jdbc);
    }

    private static String decode(String value) {
        try {
            return URLDecoder.decode(value, StandardCharsets.UTF_8);
        } catch (Exception e) {
            return value;
        }
    }

    private static String first(String... keys) {
        for (String key : keys) {
            String v = System.getProperty(key);
            if (v == null || v.isBlank()) v = System.getenv(key);
            if (v != null && !v.isBlank()) return v;
        }
        return null;
    }
}
