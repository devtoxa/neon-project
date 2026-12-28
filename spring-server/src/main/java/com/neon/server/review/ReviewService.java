package com.neon.server.review;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.neon.server.common.ApiException;
import com.neon.server.common.PageResult;
import com.neon.server.order.Order;
import com.neon.server.order.OrderRepository;
import com.neon.server.product.Product;
import com.neon.server.product.ProductRepository;
import com.neon.server.review.ReviewDtos.OpinionDto;
import com.neon.server.review.ReviewDtos.ReviewDto;
import com.neon.server.review.ReviewDtos.ReviewRequest;
import com.neon.server.user.User;

@Service
public class ReviewService {

	private static final DateTimeFormatter DATETIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
	private static final List<String> BAD_WORDS = List.of("바보", "멍청이", "쓰레기");

	private final ReviewRepository reviewRepository;
	private final OpinionRepository opinionRepository;
	private final OrderRepository orderRepository;
	private final ProductRepository productRepository;

	public ReviewService(ReviewRepository reviewRepository, OpinionRepository opinionRepository,
			OrderRepository orderRepository, ProductRepository productRepository) {
		this.reviewRepository = reviewRepository;
		this.opinionRepository = opinionRepository;
		this.orderRepository = orderRepository;
		this.productRepository = productRepository;
	}

	// -------------------------------------------------------------- reviews

	@Transactional
	public ReviewDto createReview(User user, String orderNo, ReviewRequest req) {
		if (req == null || req.productId() == null) {
			throw ApiException.badRequest("리뷰를 작성할 상품이 없어요");
		}
		if (req.rating() == null || req.rating() < 1 || req.rating() > 5) {
			throw ApiException.badRequest("별점은 1~5점 사이로 선택하세요");
		}
		String body = req.body() == null ? "" : req.body().trim();
		if (body.isEmpty()) {
			throw ApiException.badRequest("댓글 내용을 입력하세요");
		}
		if (body.length() > 2000) {
			body = body.substring(0, 2000);
		}

		Order order = orderRepository.findWithItemsByOrderNo(orderNo)
				.orElseThrow(() -> ApiException.notFound("주문을 찾지 못했어요"));
		if (order.getSource() != Order.Source.REAL || order.getUser() == null
				|| !order.getUser().getId().equals(user.getId())) {
			throw ApiException.forbidden("본인 주문에만 리뷰를 작성할 수 있어요");
		}
		if (order.getState() != Order.State.DONE) {
			throw ApiException.badRequest("배송 완료된 주문만 리뷰 댓글을 작성할 수 있어요");
		}
		boolean ordered = order.getItems().stream().anyMatch(it -> req.productId().equals(it.getProductId()));
		if (!ordered) {
			throw ApiException.badRequest("주문한 상품에만 댓글을 작성할 수 있어요");
		}
		Product product = productRepository.findById(req.productId())
				.orElseThrow(() -> ApiException.badRequest("상품을 찾지 못했어요"));

		Review review = new Review();
		review.setProductId(product.getId());
		review.setProductName(product.getName());
		review.setUser(user);
		review.setAuthorName(user.getNickname());
		review.setRating(req.rating());
		review.setBody(body);
		review.setCreatedAt(LocalDateTime.now());
		review.setActive(true);
		reviewRepository.save(review);
		recalculateRating(product);
		return toDto(review, user.getId());
	}

	@Transactional(readOnly = true)
	public PageResult<ReviewDto> myReviews(User user, String q, int page, int size) {
		int p = Math.max(1, page);
		int s = Math.min(Math.max(1, size), 50);
		String query = q == null ? "" : q.trim();
		Page<Review> result = reviewRepository.searchMine(user.getId(), query,
				PageRequest.of(p - 1, s, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
		List<ReviewDto> content = result.getContent().stream().map(r -> toDto(r, user.getId())).toList();
		return PageResult.of(content, p, s, result.getTotalElements());
	}

	@Transactional
	public void deleteReview(User user, Long reviewId) {
		Review review = reviewRepository.findWithUser(reviewId)
				.orElseThrow(() -> ApiException.notFound("리뷰를 찾지 못했어요"));
		if (!review.getUser().getId().equals(user.getId())) {
			throw ApiException.forbidden("본인이 작성한 리뷰만 삭제할 수 있어요");
		}
		review.setActive(false);
		reviewRepository.save(review);
		productRepository.findById(review.getProductId()).ifPresent(this::recalculateRating);
	}

	@Transactional(readOnly = true)
	public PageResult<ReviewDto> reviewsPage(Long productId, Long viewerId, int page, int size) {
		int s = Math.min(Math.max(1, size), 50);
		long total = reviewRepository.countByProductIdAndActiveTrue(productId);
		int totalPages = (int) Math.max(1, Math.ceil(total / (double) s));
		int p = Math.min(Math.max(1, page), totalPages);
		Page<Review> result = reviewRepository.findByProductIdAndActiveTrue(productId,
				PageRequest.of(p - 1, s, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
		List<ReviewDto> content = result.getContent().stream().map(r -> toDto(r, viewerId)).toList();
		return PageResult.of(content, p, s, total);
	}

	@Transactional(readOnly = true)
	public long reviewCount(Long productId) {
		return reviewRepository.countByProductIdAndActiveTrue(productId);
	}

	// ------------------------------------------------------------- opinions

	@Transactional
	public OpinionDto addOpinion(User user, Long productId, String rawBody) {
		Product product = productRepository.findByIdAndDeletedFalse(productId)
				.orElseThrow(() -> ApiException.notFound("상품을 찾지 못했어요"));
		if (!product.isPublicSellable()) {
			throw ApiException.badRequest("판매 중인 공개 상품이 아니에요");
		}
		String body = rawBody == null ? "" : rawBody.trim();
		if (body.isEmpty()) {
			throw ApiException.badRequest("의견 내용을 입력하세요");
		}
		if (body.length() > 1000) {
			body = body.substring(0, 1000);
		}
		Opinion opinion = new Opinion();
		opinion.setProductId(product.getId());
		opinion.setUser(user);
		opinion.setAuthorName(user.getNickname());
		opinion.setBody(maskBadWords(body));
		opinion.setCreatedAt(LocalDateTime.now());
		opinion.setActive(true);
		opinionRepository.save(opinion);
		return toOpinionDto(opinion, user.getId());
	}

	@Transactional
	public void deleteOpinion(User user, Long opinionId) {
		Opinion opinion = opinionRepository.findWithUserById(opinionId)
				.orElseThrow(() -> ApiException.notFound("의견을 찾지 못했어요"));
		if (!opinion.getUser().getId().equals(user.getId())) {
			throw ApiException.forbidden("본인이 작성한 의견만 삭제할 수 있어요");
		}
		opinion.setActive(false);
		opinionRepository.save(opinion);
	}

	@Transactional(readOnly = true)
	public PageResult<OpinionDto> opinionsPage(Long productId, Long viewerId, int page, int size) {
		int s = Math.min(Math.max(1, size), 50);
		long total = opinionRepository.countByProductIdAndActiveTrue(productId);
		int totalPages = (int) Math.max(1, Math.ceil(total / (double) s));
		int p = Math.min(Math.max(1, page), totalPages);
		Page<Opinion> result = opinionRepository.findByProductIdAndActiveTrue(productId,
				PageRequest.of(p - 1, s, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
		List<OpinionDto> content = result.getContent().stream().map(o -> toOpinionDto(o, viewerId)).toList();
		return PageResult.of(content, p, s, total);
	}

	@Transactional(readOnly = true)
	public long opinionCount(Long productId) {
		return opinionRepository.countByProductIdAndActiveTrue(productId);
	}

	// -------------------------------------------------------------- helpers

	private void recalculateRating(Product product) {
		List<Review> active = reviewRepository.findByProductIdAndActiveTrue(product.getId());
		if (active.isEmpty()) {
			return;
		}
		double avg = active.stream().mapToInt(Review::getRating).average().orElse(product.getRating());
		product.setRating(Math.round(avg * 10.0) / 10.0);
		productRepository.save(product);
	}

	private static String maskBadWords(String text) {
		String out = text;
		for (String w : BAD_WORDS) {
			out = out.replace(w, "*".repeat(w.length()));
		}
		return out;
	}

	private ReviewDto toDto(Review r, Long viewerId) {
		String image = productRepository.findById(r.getProductId()).map(Product::getImageUrl).orElse("");
		Long ownerId = r.getUser() == null ? null : r.getUser().getId();
		return new ReviewDto(r.getId(), r.getProductId(), r.getProductName(), image, r.getRating(), r.getBody(),
				r.getAuthorName(), r.getCreatedAt().format(DATETIME), viewerId != null && viewerId.equals(ownerId));
	}

	private OpinionDto toOpinionDto(Opinion o, Long viewerId) {
		Long ownerId = o.getUser() == null ? null : o.getUser().getId();
		return new OpinionDto(o.getId(), o.getProductId(), o.getAuthorName(), o.getBody(),
				o.getCreatedAt().format(DATETIME), viewerId != null && viewerId.equals(ownerId));
	}
}
