package com.neon.server.user;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "users", indexes = { @Index(name = "idx_users_username", columnList = "username", unique = true) })
@Getter
@Setter
@NoArgsConstructor
public class User {

	public enum Role {
		OWNER, STAFF, USER
	}

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, unique = true, length = 30)
	private String username;

	@Column(nullable = false, length = 100)
	private String passwordHash;

	@Column(nullable = false, length = 30)
	private String nickname;

	@Column(length = 100)
	private String email;

	@Column(length = 20)
	private String phone;

	@Column(length = 200)
	private String address;

	/**
	 * File ID of the uploaded profile photo stored in uploads/profiles/{profileImageId}.{ext}.
	 * Null means the default person icon is shown. The public URL is derived from this ID.
	 */
	@Column(length = 40)
	private String profileImageId;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private Role role = Role.USER;

	@Column(nullable = false)
	private boolean active = true;

	@Column(nullable = false)
	private boolean marketingAgree = false;

	@Column(nullable = false)
	private LocalDateTime createdAt = LocalDateTime.now();

	public boolean isAdmin() {
		return role == Role.OWNER || role == Role.STAFF;
	}
}
