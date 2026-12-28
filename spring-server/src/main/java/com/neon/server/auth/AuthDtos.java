package com.neon.server.auth;

import com.neon.server.user.UserDtos.UserDto;

public class AuthDtos {

	public record LoginRequest(String username, String password) {
	}

	public record SignupRequest(String username, String nickname, String password, String passwordConfirm,
			String phone, String address, Boolean agreeTerms, Boolean agreeCollect, Boolean agreePrivacy,
			Boolean marketing) {
	}

	public record AuthResponse(String accessToken, String tokenType, long expiresIn, UserDto user) {
	}

	public record AvailabilityResponse(boolean available, String message) {
	}
}
