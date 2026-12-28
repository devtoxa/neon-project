package com.neon.server.review;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.neon.server.common.PageResult;
import com.neon.server.review.ReviewDtos.OpinionDto;
import com.neon.server.review.ReviewDtos.OpinionRequest;
import com.neon.server.review.ReviewDtos.ReviewDto;
import com.neon.server.review.ReviewDtos.ReviewRequest;
import com.neon.server.security.AuthPrincipal;
import com.neon.server.security.CurrentUser;
import com.neon.server.user.User;

@RestController
@RequestMapping("/api/v1")
public class ReviewController {

	private final ReviewService reviewService;
	private final CurrentUser currentUser;

	public ReviewController(ReviewService reviewService, CurrentUser currentUser) {
		this.reviewService = reviewService;
		this.currentUser = currentUser;
	}

	// ----------------------------------------------------- public (paged)

	@GetMapping("/shop/products/{productId}/reviews")
	public PageResult<ReviewDto> productReviews(@PathVariable Long productId,
			@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "5") int size) {
		AuthPrincipal p = currentUser.principalOrNull();
		return reviewService.reviewsPage(productId, p == null ? null : p.id(), page, size);
	}

	@GetMapping("/shop/products/{productId}/opinions")
	public PageResult<OpinionDto> productOpinions(@PathVariable Long productId,
			@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "5") int size) {
		AuthPrincipal p = currentUser.principalOrNull();
		return reviewService.opinionsPage(productId, p == null ? null : p.id(), page, size);
	}

	// ----------------------------------------------------- admin (paged)

	@GetMapping("/admin/products/{productId}/reviews")
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public PageResult<ReviewDto> adminProductReviews(@PathVariable Long productId,
			@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "5") int size) {
		AuthPrincipal p = currentUser.principalOrNull();
		return reviewService.reviewsPage(productId, p == null ? null : p.id(), page, size);
	}

	@GetMapping("/admin/products/{productId}/opinions")
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public PageResult<OpinionDto> adminProductOpinions(@PathVariable Long productId,
			@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "5") int size) {
		AuthPrincipal p = currentUser.principalOrNull();
		return reviewService.opinionsPage(productId, p == null ? null : p.id(), page, size);
	}

	// ------------------------------------------------------------ customer

	@PostMapping("/shop/products/{productId}/opinions")
	@PreAuthorize("hasRole('USER')")
	public OpinionDto addOpinion(@PathVariable Long productId, @RequestBody OpinionRequest req) {
		User user = currentUser.require();
		return reviewService.addOpinion(user, productId, req == null ? null : req.body());
	}

	@DeleteMapping("/shop/opinions/{opinionId}")
	@PreAuthorize("hasRole('USER')")
	public ResponseEntity<Void> deleteOpinion(@PathVariable Long opinionId) {
		reviewService.deleteOpinion(currentUser.require(), opinionId);
		return ResponseEntity.noContent().build();
	}

	@GetMapping("/shop/reviews/me")
	@PreAuthorize("hasRole('USER')")
	public PageResult<ReviewDto> myReviews(@RequestParam(defaultValue = "") String q,
			@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "5") int size) {
		return reviewService.myReviews(currentUser.require(), q, page, size);
	}

	@DeleteMapping("/shop/reviews/{reviewId}")
	@PreAuthorize("hasRole('USER')")
	public ResponseEntity<Void> deleteReview(@PathVariable Long reviewId) {
		reviewService.deleteReview(currentUser.require(), reviewId);
		return ResponseEntity.noContent().build();
	}

	@PostMapping("/shop/orders/{orderNo}/reviews")
	@PreAuthorize("hasRole('USER')")
	public ReviewDto createReview(@PathVariable String orderNo, @RequestBody ReviewRequest req) {
		return reviewService.createReview(currentUser.require(), orderNo, req);
	}
}
