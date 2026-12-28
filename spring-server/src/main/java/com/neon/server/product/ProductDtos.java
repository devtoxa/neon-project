package com.neon.server.product;

import java.time.format.DateTimeFormatter;
import java.util.List;

import com.neon.server.review.ReviewDtos.OpinionDto;
import com.neon.server.review.ReviewDtos.ReviewDto;

public class ProductDtos {

	private static final DateTimeFormatter DATETIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

	public record ProductRequest(String name, String category, String brand, String modelName, String spec,
			String location, String unit, Integer price, Integer safetyStock, Integer stock, String supplier,
			Integer leadTimeDays, Boolean publicYn, String status, String description, List<String> images) {
	}

	/**
	 * Public DTO — must never contain safetyStock, supplier or warehouse location info.
	 * Location is only exposed to admins through AdminProductDto.
	 */
	public record PublicProductDto(Long id, String name, String category, String brand, int price, int stock,
			String status, String imageUrl, List<String> images, double rating, int salesCount, int likes,
			String unit, String description, String modelName, String spec) {
		public static PublicProductDto from(Product p) {
			return new PublicProductDto(p.getId(), p.getName(), p.getCategory(), p.getBrand(), p.getPrice(), p.getStock(),
					p.getStatus().getLabel(), p.getImageUrl(), List.copyOf(p.getImages()), p.getRating(),
					p.getSalesCount(), p.getLikes(), p.getUnit(), p.getDescription(), p.getModelName(), p.getSpec());
		}
	}

	public record AdminProductDto(Long id, String name, String category, String brand, String modelName, String spec,
			String location, String unit, int price, int safetyStock, int stock, String supplier, int leadTimeDays,
			boolean publicYn, String status, String description, List<String> images, String imageUrl, double rating,
			int salesCount, int likes, String createdAt, String updatedAt) {
		public static AdminProductDto from(Product p) {
			return new AdminProductDto(p.getId(), p.getName(), p.getCategory(), p.getBrand(), p.getModelName(),
					p.getSpec(), p.getLocation(), p.getUnit(), p.getPrice(), p.getSafetyStock(), p.getStock(),
					p.getSupplier(), p.getLeadTimeDays(), p.isPublicYn(), p.getStatus().getLabel(), p.getDescription(),
					List.copyOf(p.getImages()), p.getImageUrl(), p.getRating(), p.getSalesCount(), p.getLikes(),
					p.getCreatedAt() == null ? "" : p.getCreatedAt().format(DATETIME),
					p.getUpdatedAt() == null ? "" : p.getUpdatedAt().format(DATETIME));
		}
	}

	public record ProductListResponse(List<AdminProductDto> content, int page, int size, long total, int totalPages,
			long publicCount, long totalProducts) {
	}

	public record InventoryResponse(List<AdminProductDto> content, int page, int size, long total, int totalPages,
			long lowCount, long totalProducts) {
	}

	public record RankItem(int rank, PublicProductDto product) {
	}

	public record CategoryRanking(String category, int count, long sales, List<RankItem> ranks) {
	}

	public record HomeCategoryCard(String category, String title, long sales, int count, String image, boolean all,
			List<RankItem> ranks) {
	}

	public record RecommendationDto(PublicProductDto product, String reason, double score) {
	}

	/** Reviews/opinions are paged separately via /products/{id}/reviews and /opinions; the detail only carries counts. */
	public record PublicProductDetail(PublicProductDto product, long reviewCount, long opinionCount,
			List<RecommendationDto> recommendations) {
	}

	public record AdminProductDetail(AdminProductDto product, long reviewCount, long opinionCount) {
	}

	public record MovementDto(Long id, Long productId, String productName, String type, int qty, int before, int after,
			String refNo, String note, String actor, String datetime) {
	}

	public record StockAdjustRequest(Integer stock, Integer delta, String note) {
	}

	public record StatusRequest(String status) {
	}

	public record UploadResponse(String url) {
	}
}
