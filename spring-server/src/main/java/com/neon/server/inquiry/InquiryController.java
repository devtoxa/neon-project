package com.neon.server.inquiry;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.neon.server.common.PageResult;
import com.neon.server.inquiry.InquiryService.CreateInquiryRequest;
import com.neon.server.inquiry.InquiryService.InquiryDetail;
import com.neon.server.inquiry.InquiryService.InquirySummary;
import com.neon.server.inquiry.InquiryService.ReplyRequest;
import com.neon.server.security.CurrentUser;
import com.neon.server.security.AuthPrincipal;
import com.neon.server.user.User;

@RestController
@RequestMapping("/api/v1")
public class InquiryController {

	private final InquiryService inquiryService;
	private final CurrentUser currentUser;

	public InquiryController(InquiryService inquiryService, CurrentUser currentUser) {
		this.inquiryService = inquiryService;
		this.currentUser = currentUser;
	}

	// ------------------------------------------------------------- customer

	@PostMapping("/shop/inquiries")
	@PreAuthorize("hasRole('USER')")
	public InquiryDetail create(@RequestBody CreateInquiryRequest req) {
		return inquiryService.create(currentUser.require(), req);
	}

	@GetMapping("/shop/inquiries/me")
	@PreAuthorize("hasRole('USER')")
	public PageResult<InquirySummary> myInquiries(@RequestParam(defaultValue = "1") int page,
			@RequestParam(defaultValue = "5") int size) {
		return inquiryService.listMine(currentUser.require(), page, size);
	}

	@GetMapping("/shop/inquiries/{id}")
	public InquiryDetail detail(@PathVariable Long id) {
		AuthPrincipal p = currentUser.requirePrincipal();
		boolean admin = isAdmin(p);
		User user = admin ? null : currentUser.require();
		return inquiryService.detail(id, user, admin);
	}

	@PostMapping("/shop/inquiries/{id}/replies")
	public InquiryDetail reply(@PathVariable Long id, @RequestBody ReplyRequest req) {
		AuthPrincipal p = currentUser.requirePrincipal();
		boolean admin = isAdmin(p);
		User user = admin ? null : currentUser.require();
		return inquiryService.reply(id, user, admin, req == null ? null : req.body());
	}

	/** Only the customer who wrote the inquiry may mark it resolved. */
	@PostMapping("/shop/inquiries/{id}/resolve")
	@PreAuthorize("hasRole('USER')")
	public InquiryDetail resolve(@PathVariable Long id) {
		return inquiryService.resolve(id, currentUser.require(), false);
	}

	// ---------------------------------------------------------------- admin

	@GetMapping("/admin/inquiries")
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public PageResult<InquirySummary> adminList(@RequestParam(defaultValue = "1") int page,
			@RequestParam(defaultValue = "5") int size) {
		return inquiryService.listAdmin(page, size);
	}

	@GetMapping("/admin/inquiries/{id}")
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public InquiryDetail adminDetail(@PathVariable Long id) {
		AuthPrincipal p = currentUser.requirePrincipal();
		return inquiryService.detail(id, null, isAdmin(p));
	}

	@PostMapping("/admin/inquiries/{id}/replies")
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public InquiryDetail adminReply(@PathVariable Long id, @RequestBody ReplyRequest req) {
		AuthPrincipal p = currentUser.requirePrincipal();
		return inquiryService.reply(id, null, isAdmin(p), req == null ? null : req.body());
	}

	private static boolean isAdmin(AuthPrincipal p) {
		return "OWNER".equals(p.role()) || "STAFF".equals(p.role());
	}
}
