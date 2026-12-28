package com.neon.server.user;

import java.time.format.DateTimeFormatter;

public class UserDtos {

	private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("yyyy-MM-dd");

	public record UserDto(Long id, String username, String nickname, String email, String phone, String address,
			String role, boolean marketingAgree, String joinedAt, String profileImageId, String profileImageUrl) {
		public static UserDto from(User u) {
			String id = u.getProfileImageId();
			return new UserDto(u.getId(), u.getUsername(), u.getNickname(), u.getEmail(), u.getPhone(), u.getAddress(),
					u.getRole().name(), u.isMarketingAgree(),
					u.getCreatedAt() == null ? "" : u.getCreatedAt().format(DATE), id,
					com.neon.server.common.FileStorageService.profileUrl(id));
		}
	}

	public record UpdateProfileRequest(String nickname, String phone, String address) {
	}

	public record ChangePasswordRequest(String currentPassword, String newPassword, String newPasswordConfirm) {
	}

	public record MemberDto(Long id, String username, String nickname, String phone, String address, String joinedAt,
			boolean active, String status) {
		public static MemberDto from(User u) {
			return new MemberDto(u.getId(), u.getUsername(), u.getNickname(), u.getPhone(), u.getAddress(),
					u.getCreatedAt() == null ? "-" : u.getCreatedAt().format(DATE), u.isActive(),
					u.isActive() ? "활성" : "비활성");
		}
	}

	public record StatusRequest(Boolean active) {
	}
}
