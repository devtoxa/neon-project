package com.neon.server.security;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import com.neon.server.common.ApiException;
import com.neon.server.user.User;
import com.neon.server.user.UserRepository;

@Component
public class CurrentUser {

	private final UserRepository userRepository;

	public CurrentUser(UserRepository userRepository) {
		this.userRepository = userRepository;
	}

	public AuthPrincipal principalOrNull() {
		Authentication auth = SecurityContextHolder.getContext().getAuthentication();
		if (auth == null || !auth.isAuthenticated() || !(auth.getPrincipal() instanceof AuthPrincipal p)) {
			return null;
		}
		return p;
	}

	public AuthPrincipal requirePrincipal() {
		AuthPrincipal p = principalOrNull();
		if (p == null) {
			throw ApiException.unauthorized("로그인이 필요합니다");
		}
		return p;
	}

	public User require() {
		AuthPrincipal p = requirePrincipal();
		return userRepository.findById(p.id())
				.filter(User::isActive)
				.orElseThrow(() -> ApiException.unauthorized("로그인이 필요합니다"));
	}
}
