package com.neon.server.product;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.neon.server.common.PageResult;
import com.neon.server.product.ProductDtos.CategoryRanking;
import com.neon.server.product.ProductDtos.HomeCategoryCard;
import com.neon.server.product.ProductDtos.PublicProductDetail;
import com.neon.server.product.ProductDtos.PublicProductDto;
import com.neon.server.product.ProductDtos.RecommendationDto;
import com.neon.server.security.AuthPrincipal;
import com.neon.server.security.CurrentUser;

/**
 * Public catalog endpoints. Product reviews/opinions (paged) are served by ReviewController:
 * GET /api/v1/shop/products/{id}/reviews and /opinions.
 */
@RestController
@RequestMapping("/api/v1/shop")
public class PublicProductController {

	private final ProductService productService;
	private final RecommendationService recommendationService;
	private final CurrentUser currentUser;

	public PublicProductController(ProductService productService, RecommendationService recommendationService,
			CurrentUser currentUser) {
		this.productService = productService;
		this.recommendationService = recommendationService;
		this.currentUser = currentUser;
	}

	@GetMapping("/home")
	public List<HomeCategoryCard> home() {
		return productService.getHome();
	}

	@GetMapping("/rankings")
	public CategoryRanking rankings(@RequestParam(defaultValue = "전체") String category) {
		return productService.getRanking(category);
	}

	@GetMapping("/categories")
	public List<String> categories() {
		return ProductService.RANK_CATEGORIES;
	}

	@GetMapping("/products")
	public PageResult<PublicProductDto> products(@RequestParam(required = false) String category,
			@RequestParam(required = false) String q, @RequestParam(defaultValue = "1") int page,
			@RequestParam(defaultValue = "8") int size) {
		return productService.listPublic(category, q, page, size);
	}

	@GetMapping("/products/{id}")
	public PublicProductDetail detail(@PathVariable Long id) {
		AuthPrincipal p = currentUser.principalOrNull();
		return productService.getPublicDetail(id, p == null ? null : p.id());
	}

	@GetMapping("/products/{id}/recommendations")
	public List<RecommendationDto> recommendations(@PathVariable Long id,
			@RequestParam(defaultValue = "5") int limit) {
		Product product = productRepositoryForRecommendation(id);
		int safeLimit = Math.min(Math.max(1, limit), 10);
		return recommendationService.recommend(product, safeLimit);
	}

	private Product productRepositoryForRecommendation(Long id) {
		// Reuse the public detail validation ("public & on sale") without exposing a separate query.
		PublicProductDetail detail = productService.getPublicDetail(id, null);
		PublicProductDto d = detail.product();
		Product p = new Product();
		p.setId(d.id());
		p.setName(d.name());
		p.setCategory(d.category());
		p.setBrand(d.brand());
		p.setPrice(d.price());
		p.setDescription(d.description());
		p.setSpec(d.spec());
		p.setRating(d.rating());
		p.setSalesCount(d.salesCount());
		p.setStatus(Product.Status.ON_SALE);
		p.setPublicYn(true);
		return p;
	}
}
