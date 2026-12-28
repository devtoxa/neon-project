package com.neon.server.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.neon.server.auth.AuthDtos.AuthResponse;
import com.neon.server.auth.AuthDtos.AvailabilityResponse;
import com.neon.server.auth.AuthDtos.LoginRequest;
import com.neon.server.auth.AuthDtos.SignupRequest;
import com.neon.server.common.ApiException;
import com.neon.server.security.CurrentUser;
import com.neon.server.security.JwtService;
import com.neon.server.user.User;
import com.neon.server.user.UserDtos.UserDto;
import com.neon.server.user.UserRepository;

import jakarta.servlet.http.HttpServletResponse;

@Service
public class AuthService {

	public static final String REFRESH_COOKIE = "refreshToken";
	public static final String REFRESH_PATH = "/api/v1/auth";

	private static final Pattern USERNAME = Pattern.compile("^[a-z][a-z0-9_]{3,15}$");
	private static final Pattern NICKNAME = Pattern.compile("^[가-힣a-zA-Z0-9]{2,10}$");
	private static final Pattern PASSWORD = Pattern.compile("^(?=.*[A-Za-z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,20}$");
	private static final Pattern PHONE = Pattern.compile("^01[016789]-\\d{3,4}-\\d{4}$");
	private static final SecureRandom RANDOM = new SecureRandom();

	private final UserRepository userRepository;
	private final RefreshTokenRepository refreshTokenRepository;
	private final PasswordEncoder passwordEncoder;
	private final JwtService jwtService;
	private final CurrentUser currentUser;
	private final long refreshDays;

	public AuthService(UserRepository userRepository, RefreshTokenRepository refreshTokenRepository,
			PasswordEncoder passwordEncoder, JwtService jwtService, CurrentUser currentUser,
			@Value("${neon.jwt.refresh-days:14}") long refreshDays) {
		this.userRepository = userRepository;
		this.refreshTokenRepository = refreshTokenRepository;
		this.passwordEncoder = passwordEncoder;
		this.jwtService = jwtService;
		this.currentUser = currentUser;
		this.refreshDays = refreshDays;
	}

	// ------------------------------------------------------------------ login

	@Transactional
	public AuthResponse login(LoginRequest req, HttpServletResponse response) {
		String username = req == null || req.username() == null ? "" : req.username().trim().toLowerCase();
		String password = req == null || req.password() == null ? "" : req.password();
		if (username.isEmpty()) {
			throw ApiException.badRequest("아이디를 입력하세요");
		}
		if (password.isEmpty()) {
			throw ApiException.badRequest("비밀번호를 입력하세요");
		}
		User user = userRepository.findByUsernameIgnoreCase(username)
				.orElseThrow(() -> ApiException.unauthorized("아이디 또는 비밀번호를 확인하세요"));
		if (!passwordEncoder.matches(password, user.getPasswordHash())) {
			throw ApiException.unauthorized("아이디 또는 비밀번호를 확인하세요");
		}
		if (!user.isActive()) {
			throw ApiException.forbidden("비활성화된 회원이에요. 관리자에게 문의하세요");
		}
		return issue(user, response);
	}

	// ----------------------------------------------------------------- signup

	@Transactional
	public AuthResponse signup(SignupRequest req, HttpServletResponse response) {
		if (req == null) {
			throw ApiException.badRequest("입력 항목을 확인해 주세요");
		}
		String username = trim(req.username());
		String nickname = trim(req.nickname());
		String password = req.password() == null ? "" : req.password();
		String passwordConfirm = req.passwordConfirm() == null ? "" : req.passwordConfirm();
		String phone = trim(req.phone());
		String address = trim(req.address());

		validateUsername(username);
		validateNickname(nickname);
		validatePassword(password);
		if (!password.equals(passwordConfirm)) {
			throw ApiException.badRequest("비밀번호가 일치하지 않아요");
		}
		if (!PHONE.matcher(phone).matches()) {
			throw ApiException.badRequest("010-1234-5678 형식으로 정확히 입력하세요");
		}
		if (address.length() < 5) {
			throw ApiException.badRequest("도로명·건물명을 포함해 5자 이상 입력하세요");
		}
		if (!Boolean.TRUE.equals(req.agreeTerms()) || !Boolean.TRUE.equals(req.agreeCollect())
				|| !Boolean.TRUE.equals(req.agreePrivacy())) {
			throw ApiException.badRequest("필수 동의 항목을 모두 체크해 주세요");
		}

		User user = new User();
		user.setUsername(username);
		user.setNickname(nickname);
		user.setPasswordHash(passwordEncoder.encode(password));
		user.setPhone(phone);
		user.setAddress(address);
		user.setEmail("");
		user.setRole(User.Role.USER);
		user.setActive(true);
		user.setMarketingAgree(Boolean.TRUE.equals(req.marketing()));
		userRepository.save(user);
		return issue(user, response);
	}

	public void validateUsername(String username) {
		if (username.isEmpty()) {
			throw ApiException.badRequest("아이디를 입력하세요");
		}
		if (!USERNAME.matcher(username).matches()) {
			throw ApiException.badRequest("영문 소문자로 시작하는 4~16자 영문·숫자·_만 사용할 수 있어요");
		}
		if (username.equals("admin")) {
			throw ApiException.badRequest("admin은 사용할 수 없는 아이디예요");
		}
		if (userRepository.existsByUsernameIgnoreCase(username)) {
			throw ApiException.conflict("이미 사용 중인 아이디예요");
		}
	}

	public void validateNickname(String nickname) {
		if (nickname.isEmpty()) {
			throw ApiException.badRequest("닉네임을 입력하세요");
		}
		if (!NICKNAME.matcher(nickname).matches()) {
			throw ApiException.badRequest("2~10자 한글·영문·숫자만 사용할 수 있어요 (공백 불가)");
		}
		if (userRepository.existsByNickname(nickname)) {
			throw ApiException.conflict("이미 사용 중인 닉네임이에요");
		}
	}

	public void validatePassword(String password) {
		if (password.isEmpty()) {
			throw ApiException.badRequest("비밀번호를 입력하세요");
		}
		if (password.chars().anyMatch(Character::isWhitespace)) {
			throw ApiException.badRequest("비밀번호에는 공백을 사용할 수 없어요");
		}
		if (!PASSWORD.matcher(password).matches()) {
			throw ApiException.badRequest("8~20자 영문·숫자·특수문자를 모두 포함하세요");
		}
	}

	@Transactional(readOnly = true)
	public AvailabilityResponse checkUsername(String value) {
		String v = trim(value);
		try {
			validateUsername(v);
			return new AvailabilityResponse(true, "사용할 수 있는 아이디예요");
		} catch (ApiException e) {
			return new AvailabilityResponse(false, e.getMessage());
		}
	}

	@Transactional(readOnly = true)
	public AvailabilityResponse checkNickname(String value) {
		String v = trim(value);
		try {
			validateNickname(v);
			return new AvailabilityResponse(true, "사용할 수 있는 닉네임이에요");
		} catch (ApiException e) {
			return new AvailabilityResponse(false, e.getMessage());
		}
	}

	// ---------------------------------------------------------------- refresh

	@Transactional
	public AuthResponse refresh(String rawRefreshToken, HttpServletResponse response) {
		if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
			throw ApiException.unauthorized("로그인이 필요합니다");
		}
		RefreshToken token = refreshTokenRepository.findByTokenHash(sha256(rawRefreshToken))
				.orElseThrow(() -> ApiException.unauthorized("로그인이 필요합니다"));

		if (token.isRevoked()) {
			// Reuse of a rotated/revoked refresh token: revoke the whole family.
			refreshTokenRepository.revokeAllByUserId(token.getUser().getId());
			clearRefreshCookie(response);
			throw ApiException.unauthorized("세션이 만료되었어요. 다시 로그인해 주세요");
		}
		if (token.getExpiresAt().isBefore(Instant.now())) {
			token.setRevoked(true);
			refreshTokenRepository.save(token);
			clearRefreshCookie(response);
			throw ApiException.unauthorized("세션이 만료되었어요. 다시 로그인해 주세요");
		}
		User user = token.getUser();
		if (!user.isActive()) {
			refreshTokenRepository.revokeAllByUserId(user.getId());
			clearRefreshCookie(response);
			throw ApiException.forbidden("비활성화된 회원이에요. 관리자에게 문의하세요");
		}

		// Rotation: old token is revoked, a brand new one is issued.
		token.setRevoked(true);
		refreshTokenRepository.save(token);
		return issue(user, response);
	}

	@Transactional
	public void logout(String rawRefreshToken, HttpServletResponse response) {
		if (rawRefreshToken != null && !rawRefreshToken.isBlank()) {
			refreshTokenRepository.findByTokenHash(sha256(rawRefreshToken)).ifPresent(t -> {
				t.setRevoked(true);
				refreshTokenRepository.save(t);
			});
		}
		clearRefreshCookie(response);
	}

	@Transactional(readOnly = true)
	public UserDto me() {
		return UserDto.from(currentUser.require());
	}

	public void revokeAllForUser(Long userId) {
		refreshTokenRepository.revokeAllByUserId(userId);
	}

	// ---------------------------------------------------------------- helpers

	private AuthResponse issue(User user, HttpServletResponse response) {
		String accessToken = jwtService.createAccessToken(user);
		String rawRefresh = newRefreshToken();
		Instant expiresAt = Instant.now().plus(Duration.ofDays(refreshDays));
		refreshTokenRepository.save(new RefreshToken(user, sha256(rawRefresh), expiresAt));

		ResponseCookie cookie = ResponseCookie.from(REFRESH_COOKIE, rawRefresh)
				.httpOnly(true)
				.secure(false) // local http dev
				.sameSite("Lax")
				.path(REFRESH_PATH)
				.maxAge(Duration.ofDays(refreshDays))
				.build();
		response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
		return new AuthResponse(accessToken, "Bearer", jwtService.accessSeconds(), UserDto.from(user));
	}

	private void clearRefreshCookie(HttpServletResponse response) {
		ResponseCookie cookie = ResponseCookie.from(REFRESH_COOKIE, "")
				.httpOnly(true)
				.secure(false)
				.sameSite("Lax")
				.path(REFRESH_PATH)
				.maxAge(0)
				.build();
		response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
	}

	private static String newRefreshToken() {
		byte[] bytes = new byte[48];
		RANDOM.nextBytes(bytes);
		return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
	}

	public static String sha256(String value) {
		try {
			MessageDigest md = MessageDigest.getInstance("SHA-256");
			return HexFormat.of().formatHex(md.digest(value.getBytes(StandardCharsets.UTF_8)));
		} catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}

	private static String trim(String s) {
		return s == null ? "" : s.trim();
	}
}
