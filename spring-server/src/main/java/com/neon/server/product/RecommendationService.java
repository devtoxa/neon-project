package com.neon.server.product;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.neon.server.ai.AiClient;
import com.neon.server.ai.AiDtos.Candidate;
import com.neon.server.ai.AiDtos.RecommendItem;
import com.neon.server.ai.AiDtos.RecommendRequest;
import com.neon.server.ai.AiDtos.RecommendResponse;
import com.neon.server.product.ProductDtos.PublicProductDto;
import com.neon.server.product.ProductDtos.RecommendationDto;

import org.jsoup.Jsoup;

/**
 * "함께 보면 좋은 상품": asks python-ai for vector-similar products (spec/description/reviews),
 * and falls back to same-category best sellers when the AI server is not available.
 */
@Service
public class RecommendationService {

	private static final Logger log = LoggerFactory.getLogger(RecommendationService.class);

	private final ProductRepository productRepository;
	private final AiClient aiClient;

	public RecommendationService(ProductRepository productRepository, AiClient aiClient) {
		this.productRepository = productRepository;
		this.aiClient = aiClient;
	}

	public List<RecommendationDto> recommend(Product base, int limit) {
		List<Product> sellable = productRepository
				.findByDeletedFalseAndPublicYnTrueAndStatusOrderBySalesCountDescIdAsc(Product.Status.ON_SALE).stream()
				.filter(p -> !p.getId().equals(base.getId()))
				.toList();
		Map<Long, Product> byId = new LinkedHashMap<>();
		for (Product p : sellable) {
			byId.put(p.getId(), p);
		}

		try {
			List<Candidate> candidates = sellable.stream()
					.map(p -> new Candidate(p.getId(), p.getName(), p.getCategory(), p.getPrice(), text(p)))
					.toList();
			RecommendResponse res = aiClient.recommend(new RecommendRequest(base.getId(), text(base), limit, candidates));
			if (res != null && res.items() != null && !res.items().isEmpty()) {
				List<RecommendationDto> out = new ArrayList<>();
				for (RecommendItem item : res.items()) {
					Product p = byId.get(item.productId());
					if (p != null && out.size() < limit) {
						out.add(new RecommendationDto(PublicProductDto.from(p), item.reason(), item.score()));
					}
				}
				if (!out.isEmpty()) {
					return out;
				}
			}
		} catch (Exception e) {
			log.warn("python-ai recommend failed ({}). Using same-category fallback.", e.getMessage());
		}
		return fallback(base, sellable, limit);
	}

	private List<RecommendationDto> fallback(Product base, List<Product> sellable, int limit) {
		Comparator<Product> bySales = Comparator.comparingInt(Product::getSalesCount).reversed()
				.thenComparing(Product::getId);
		List<Product> sameCategory = sellable.stream().filter(p -> p.getCategory().equals(base.getCategory()))
				.sorted(bySales).limit(limit).toList();
		List<Product> pool = new ArrayList<>(sameCategory);
		if (pool.size() < limit) {
			sellable.stream().sorted(bySales).filter(p -> !pool.contains(p)).limit(limit - pool.size())
					.forEach(pool::add);
		}
		return pool.stream()
				.map(p -> new RecommendationDto(PublicProductDto.from(p),
						p.getCategory().equals(base.getCategory()) ? "같은 카테고리 인기 상품" : "함께 많이 찾는 상품", 0.0))
				.toList();
	}

	private static String text(Product p) {
		String desc = p.getDescription() == null ? "" : Jsoup.parse(p.getDescription()).text();
		if (desc.length() > 400) {
			desc = desc.substring(0, 400);
		}
		return String.join(" ", p.getName(), p.getCategory(), p.getBrand() == null ? "" : p.getBrand(),
				p.getSpec() == null ? "" : p.getSpec(), desc, "평점 " + p.getRating(), "판매량 " + p.getSalesCount());
	}
}
