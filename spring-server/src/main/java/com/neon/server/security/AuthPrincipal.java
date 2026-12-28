package com.neon.server.security;

public record AuthPrincipal(Long id, String username, String role) {
}
