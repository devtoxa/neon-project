package com.neon.server.auth;

import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.neon.server.auth.AuthDtos.AuthResponse;
import com.neon.server.auth.AuthDtos.AvailabilityResponse;
import com.neon.server.auth.AuthDtos.LoginRequest;
import com.neon.server.auth.AuthDtos.SignupRequest;
import com.neon.server.user.UserDtos.UserDto;

import jakarta.servlet.http.HttpServletResponse;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

	private final AuthService authService;

	public AuthController(AuthService authService) {
		this.authService = authService;
	}

	@PostMapping("/login")
	public AuthResponse login(@RequestBody LoginRequest req, HttpServletResponse response) {
		return authService.login(req, response);
	}

	@PostMapping("/signup")
	public AuthResponse signup(@RequestBody SignupRequest req, HttpServletResponse response) {
		return authService.signup(req, response);
	}

	@PostMapping("/refresh")
	public AuthResponse refresh(
			@CookieValue(name = AuthService.REFRESH_COOKIE, required = false) String refreshToken,
			HttpServletResponse response) {
		return authService.refresh(refreshToken, response);
	}

	@PostMapping("/logout")
	public void logout(
			@CookieValue(name = AuthService.REFRESH_COOKIE, required = false) String refreshToken,
			HttpServletResponse response) {
		authService.logout(refreshToken, response);
	}

	@GetMapping("/me")
	public UserDto me() {
		return authService.me();
	}

	@GetMapping("/check-username")
	public AvailabilityResponse checkUsername(@RequestParam("value") String value) {
		return authService.checkUsername(value);
	}

	@GetMapping("/check-nickname")
	public AvailabilityResponse checkNickname(@RequestParam("value") String value) {
		return authService.checkNickname(value);
	}
}
