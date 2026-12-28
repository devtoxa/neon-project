package com.neon.server.user;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.neon.server.user.UserDtos.ChangePasswordRequest;
import com.neon.server.user.UserDtos.UpdateProfileRequest;
import com.neon.server.user.UserDtos.UserDto;

@RestController
@RequestMapping("/api/v1/users/me")
public class UserController {

	private final UserService userService;

	public UserController(UserService userService) {
		this.userService = userService;
	}

	@GetMapping
	public UserDto me() {
		return userService.me();
	}

	@PatchMapping
	public UserDto updateProfile(@RequestBody UpdateProfileRequest req) {
		return userService.updateProfile(req);
	}

	@PutMapping("/password")
	public ResponseEntity<Void> changePassword(@RequestBody ChangePasswordRequest req) {
		userService.changePassword(req);
		return ResponseEntity.noContent().build();
	}

	/** Uploads/replaces the customer's profile photo (jpg·png·gif·webp, max 5MB). */
	@PostMapping(value = "/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@PreAuthorize("hasRole('USER')")
	public UserDto uploadPhoto(@RequestParam("file") MultipartFile file) {
		return userService.updateProfilePhoto(file);
	}

	@DeleteMapping("/photo")
	@PreAuthorize("hasRole('USER')")
	public UserDto removePhoto() {
		return userService.removeProfilePhoto();
	}
}
