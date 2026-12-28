package com.neon.server.settings;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.neon.server.common.PageResult;
import com.neon.server.config.DataSeeder;
import com.neon.server.settings.SettingsService.SettingsDto;
import com.neon.server.settings.SettingsService.SettingsUpdateRequest;
import com.neon.server.user.User;
import com.neon.server.user.UserDtos.MemberDto;
import com.neon.server.user.UserDtos.StatusRequest;
import com.neon.server.user.UserRepository;
import com.neon.server.user.UserService;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasAnyRole('OWNER','STAFF')")
public class AdminSettingsController {

	private final SettingsService settingsService;
	private final UserRepository userRepository;
	private final UserService userService;
	private final DataSeeder dataSeeder;

	public AdminSettingsController(SettingsService settingsService, UserRepository userRepository,
			UserService userService, DataSeeder dataSeeder) {
		this.settingsService = settingsService;
		this.userRepository = userRepository;
		this.userService = userService;
		this.dataSeeder = dataSeeder;
	}

	@GetMapping("/settings")
	public SettingsDto settings() {
		return settingsService.dto();
	}

	@PatchMapping("/settings")
	public SettingsDto updateSettings(@RequestBody SettingsUpdateRequest req) {
		return settingsService.update(req);
	}

	/** Prototype's "데이터 초기화": wipes all rows and re-seeds demo data. */
	@PostMapping("/settings/reset")
	public ResponseEntity<Void> reset() {
		dataSeeder.resetAndSeed();
		return ResponseEntity.noContent().build();
	}

	@GetMapping("/members")
	public PageResult<MemberDto> members(@RequestParam(defaultValue = "1") int page,
			@RequestParam(defaultValue = "20") int size) {
		int s = Math.min(Math.max(1, size), 100);
		int p = Math.max(1, page);
		Page<User> result = userRepository.findByRole(User.Role.USER,
				PageRequest.of(p - 1, s, Sort.by(Sort.Order.asc("id"))));
		return PageResult.of(result.getContent().stream().map(MemberDto::from).toList(), p, s,
				result.getTotalElements());
	}

	@PatchMapping("/members/{id}/status")
	public MemberDto setMemberStatus(@PathVariable Long id, @RequestBody StatusRequest req) {
		return userService.setMemberActive(id, req == null ? null : req.active());
	}
}
