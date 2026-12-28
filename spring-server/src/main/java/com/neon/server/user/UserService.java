package com.neon.server.user;

import java.util.regex.Pattern;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.neon.server.auth.RefreshTokenRepository;
import com.neon.server.common.ApiException;
import com.neon.server.common.FileStorageService;
import com.neon.server.security.CurrentUser;
import com.neon.server.user.UserDtos.ChangePasswordRequest;
import com.neon.server.user.UserDtos.MemberDto;
import com.neon.server.user.UserDtos.UpdateProfileRequest;
import com.neon.server.user.UserDtos.UserDto;

@Service
public class UserService {

	private static final Pattern PHONE = Pattern.compile("^01[016789]-\\d{3,4}-\\d{4}$");
	private static final Pattern NICKNAME = Pattern.compile("^[가-힣a-zA-Z0-9]{2,10}$");

	private final UserRepository userRepository;
	private final RefreshTokenRepository refreshTokenRepository;
	private final PasswordEncoder passwordEncoder;
	private final CurrentUser currentUser;
	private final FileStorageService fileStorageService;

	public UserService(UserRepository userRepository, RefreshTokenRepository refreshTokenRepository,
			PasswordEncoder passwordEncoder, CurrentUser currentUser, FileStorageService fileStorageService) {
		this.userRepository = userRepository;
		this.refreshTokenRepository = refreshTokenRepository;
		this.passwordEncoder = passwordEncoder;
		this.currentUser = currentUser;
		this.fileStorageService = fileStorageService;
	}

	/**
	 * Stores a new profile photo in uploads/profiles and keeps only its file ID on the member row.
	 * The previously used photo file is removed after the new one is saved.
	 */
	@Transactional
	public UserDto updateProfilePhoto(MultipartFile file) {
		User user = currentUser.require();
		String newFileId = fileStorageService.storeProfileImage(user.getId(), file);
		String oldFileId = user.getProfileImageId();
		user.setProfileImageId(newFileId);
		userRepository.save(user);
		if (oldFileId != null && !oldFileId.equals(newFileId)) {
			fileStorageService.deleteProfileImage(oldFileId);
		}
		return UserDto.from(user);
	}

	@Transactional
	public UserDto removeProfilePhoto() {
		User user = currentUser.require();
		String oldFileId = user.getProfileImageId();
		user.setProfileImageId(null);
		userRepository.save(user);
		fileStorageService.deleteProfileImage(oldFileId);
		return UserDto.from(user);
	}

	@Transactional(readOnly = true)
	public UserDto me() {
		return UserDto.from(currentUser.require());
	}

	@Transactional
	public UserDto updateProfile(UpdateProfileRequest req) {
		User user = currentUser.require();
		if (req == null) {
			throw ApiException.badRequest("입력값을 확인하세요");
		}
		String nickname = req.nickname() == null ? "" : req.nickname().trim();
		if (nickname.isEmpty()) {
			throw ApiException.badRequest("닉네임을 입력하세요");
		}
		if (!NICKNAME.matcher(nickname).matches()) {
			throw ApiException.badRequest("2~10자 한글·영문·숫자만 사용할 수 있어요 (공백 불가)");
		}
		if (!nickname.equals(user.getNickname()) && userRepository.existsByNicknameAndIdNot(nickname, user.getId())) {
			throw ApiException.conflict("이미 사용 중인 닉네임이에요");
		}
		String phone = req.phone() == null ? "" : req.phone().trim();
		if (!phone.isEmpty() && !PHONE.matcher(phone).matches()) {
			throw ApiException.badRequest("010-1234-5678 형식으로 정확히 입력하세요");
		}
		String address = req.address() == null ? "" : req.address().trim();
		if (!address.isEmpty() && address.length() < 5) {
			throw ApiException.badRequest("도로명·건물명을 포함해 5자 이상 입력하세요");
		}
		user.setNickname(nickname);
		user.setPhone(phone);
		user.setAddress(address);
		userRepository.save(user);
		return UserDto.from(user);
	}

	@Transactional
	public void changePassword(ChangePasswordRequest req) {
		User user = currentUser.require();
		if (req == null) {
			throw ApiException.badRequest("입력값을 확인하세요");
		}
		String current = req.currentPassword() == null ? "" : req.currentPassword();
		String next = req.newPassword() == null ? "" : req.newPassword();
		String confirm = req.newPasswordConfirm() == null ? "" : req.newPasswordConfirm();
		if (current.isEmpty()) {
			throw ApiException.badRequest("현재 비밀번호를 입력하세요");
		}
		if (!passwordEncoder.matches(current, user.getPasswordHash())) {
			throw ApiException.badRequest("현재 비밀번호가 일치하지 않아요");
		}
		if (next.isEmpty()) {
			throw ApiException.badRequest("새 비밀번호를 입력하세요");
		}
		if (next.chars().anyMatch(Character::isWhitespace)
				|| !next.matches("^(?=.*[A-Za-z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,20}$")) {
			throw ApiException.badRequest("새 비밀번호는 8~20자 영문·숫자·특수문자를 모두 포함하고 공백이 없어야 해요");
		}
		if (!next.equals(confirm)) {
			throw ApiException.badRequest("새 비밀번호 확인이 일치하지 않아요");
		}
		if (next.equals(current)) {
			throw ApiException.badRequest("현재 비밀번호와 다른 비밀번호를 입력하세요");
		}
		user.setPasswordHash(passwordEncoder.encode(next));
		userRepository.save(user);
	}

	@Transactional
	public MemberDto setMemberActive(Long memberId, Boolean active) {
		if (active == null) {
			throw ApiException.badRequest("상태 값을 확인하세요");
		}
		User member = userRepository.findById(memberId).orElseThrow(() -> ApiException.notFound("회원을 찾지 못했어요"));
		if (member.getRole() != User.Role.USER) {
			throw ApiException.badRequest("관리자 계정의 상태는 변경할 수 없어요");
		}
		member.setActive(active);
		userRepository.save(member);
		if (!active) {
			// Deactivated members are logged out everywhere.
			refreshTokenRepository.revokeAllByUserId(member.getId());
		}
		return MemberDto.from(member);
	}

}
