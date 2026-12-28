package com.neon.server.product;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.jsoup.Jsoup;
import org.jsoup.safety.Safelist;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.neon.server.common.ApiException;
import com.neon.server.common.DataVersion;
import com.neon.server.common.PageResult;
import com.neon.server.product.Product.Status;
import com.neon.server.product.ProductDtos.AdminProductDetail;
import com.neon.server.product.ProductDtos.AdminProductDto;
import com.neon.server.product.ProductDtos.CategoryRanking;
import com.neon.server.product.ProductDtos.HomeCategoryCard;
import com.neon.server.product.ProductDtos.InventoryResponse;
import com.neon.server.product.ProductDtos.MovementDto;
import com.neon.server.product.ProductDtos.ProductListResponse;
import com.neon.server.product.ProductDtos.ProductRequest;
import com.neon.server.product.ProductDtos.PublicProductDetail;
import com.neon.server.product.ProductDtos.PublicProductDto;
import com.neon.server.product.ProductDtos.RankItem;
import com.neon.server.product.ProductDtos.StockAdjustRequest;
import com.neon.server.review.ReviewService;
import com.neon.server.settings.SettingsService;
import com.neon.server.user.User;

import jakarta.persistence.criteria.Predicate;

@Service
public class ProductService {

	public static final List<String> CATEGORIES = List.of("조명", "전기", "철물");
	public static final List<String> RANK_CATEGORIES = List.of("전체", "전기", "조명", "철물");
	private static final Map<String, String> CATEGORY_IMAGES = Map.of(
			"전체", "/images/power-strip.webp",
			"전기", "/images/electrical-outlet.webp",
			"조명", "/images/ceiling-light.png",
			"철물", "/images/screws.jpg");
	private static final DateTimeFormatter DATETIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

	private final ProductRepository productRepository;
	private final StockMovementRepository stockMovementRepository;
	private final StockService stockService;
	private final ReviewService reviewService;
	private final RecommendationService recommendationService;
	private final SettingsService settingsService;
	private final DataVersion dataVersion;

	public ProductService(ProductRepository productRepository, StockMovementRepository stockMovementRepository,
			StockService stockService, ReviewService reviewService, RecommendationService recommendationService,
			SettingsService settingsService, DataVersion dataVersion) {
		this.productRepository = productRepository;
		this.stockMovementRepository = stockMovementRepository;
		this.stockService = stockService;
		this.reviewService = reviewService;
		this.recommendationService = recommendationService;
		this.settingsService = settingsService;
		this.dataVersion = dataVersion;
	}

	// ------------------------------------------------------------- public

	@Transactional(readOnly = true)
	public PageResult<PublicProductDto> listPublic(String category, String q, int page, int size) {
		int s = Math.min(Math.max(1, size), 50);
		int p = Math.max(1, page);
		Page<Product> result = productRepository.findAll(publicSpec(category, q, null),
				PageRequest.of(p - 1, s, Sort.by("id").ascending()));
		return PageResult.of(result.getContent().stream().map(PublicProductDto::from).toList(), p, s,
				result.getTotalElements());
	}

	@Transactional(readOnly = true)
	public List<HomeCategoryCard> getHome() {
		List<Product> pool = productRepository.findByDeletedFalseAndPublicYnTrueAndStatusOrderBySalesCountDescIdAsc(
				Status.ON_SALE);
		if (pool.isEmpty()) {
			return List.of();
		}
		List<HomeCategoryCard> cards = new ArrayList<>();
		long allSales = pool.stream().mapToLong(Product::getSalesCount).sum();
		cards.add(new HomeCategoryCard("전체", "전체 카테고리", allSales, pool.size(), CATEGORY_IMAGES.get("전체"), true,
				rankItems(pool, 10)));
		List<HomeCategoryCard> cats = new ArrayList<>();
		for (String cat : CATEGORIES) {
			List<Product> catPool = pool.stream().filter(p -> cat.equals(p.getCategory())).toList();
			if (catPool.isEmpty()) {
				continue;
			}
			long sales = catPool.stream().mapToLong(Product::getSalesCount).sum();
			cats.add(new HomeCategoryCard(cat, cat + " 카테고리", sales, catPool.size(),
					CATEGORY_IMAGES.getOrDefault(cat, catPool.get(0).getImageUrl()), false, rankItems(catPool, 10)));
		}
		cats.sort(Comparator.comparingLong(HomeCategoryCard::sales).reversed()
				.thenComparing(HomeCategoryCard::category));
		cards.addAll(cats);
		return cards;
	}

	@Transactional(readOnly = true)
	public CategoryRanking getRanking(String category) {
		String cat = category == null || category.isBlank() ? "전체" : category.trim();
		if (!RANK_CATEGORIES.contains(cat)) {
			throw ApiException.badRequest("카테고리를 확인하세요");
		}
		List<Product> pool = productRepository.findByDeletedFalseAndPublicYnTrueAndStatusOrderBySalesCountDescIdAsc(
				Status.ON_SALE).stream().filter(p -> "전체".equals(cat) || cat.equals(p.getCategory())).toList();
		long sales = pool.stream().mapToLong(Product::getSalesCount).sum();
		return new CategoryRanking(cat, pool.size(), sales, rankItems(pool, 10));
	}

	@Transactional(readOnly = true)
	public PublicProductDetail getPublicDetail(Long id, Long viewerId) {
		Product p = productRepository.findByIdAndDeletedFalse(id)
				.orElseThrow(() -> ApiException.notFound("상품을 찾지 못했어요"));
		if (!p.isPublicSellable()) {
			throw ApiException.notFound("판매 중인 공개 상품이 아니에요");
		}
		return new PublicProductDetail(PublicProductDto.from(p), reviewService.reviewCount(p.getId()),
				reviewService.opinionCount(p.getId()), recommendationService.recommend(p, 5));
	}

	/** TOP N seller ranking by sales count (no rank change delta). */
	private List<RankItem> rankItems(List<Product> pool, int limit) {
		List<Product> sorted = new ArrayList<>(pool);
		sorted.sort(Comparator.comparingInt(Product::getSalesCount).reversed().thenComparing(Product::getId));
		List<RankItem> out = new ArrayList<>();
		for (int i = 0; i < Math.min(limit, sorted.size()); i++) {
			out.add(new RankItem(i + 1, PublicProductDto.from(sorted.get(i))));
		}
		return out;
	}

	private Specification<Product> publicSpec(String category, String q, Status status) {
		return (root, query, cb) -> {
			List<Predicate> ps = new ArrayList<>();
			ps.add(cb.isFalse(root.get("deleted")));
			ps.add(cb.isTrue(root.get("publicYn")));
			ps.add(cb.equal(root.get("status"), Status.ON_SALE));
			if (category != null && !category.isBlank() && !"전체".equals(category.trim())) {
				ps.add(cb.equal(root.get("category"), category.trim()));
			}
			if (q != null && !q.isBlank()) {
				String like = "%" + q.trim().toLowerCase() + "%";
				ps.add(cb.or(cb.like(cb.lower(root.get("name")), like),
						cb.like(cb.lower(cb.coalesce(root.get("brand"), "")), like),
						cb.like(cb.lower(root.get("category")), like)));
			}
			return cb.and(ps.toArray(new Predicate[0]));
		};
	}

	// -------------------------------------------------------------- admin

	@Transactional(readOnly = true)
	public ProductListResponse listAdmin(String category, String q, int page, int size) {
		int s = Math.min(Math.max(1, size), 50);
		int p = Math.max(1, page);
		Specification<Product> spec = (root, query, cb) -> {
			List<Predicate> ps = new ArrayList<>();
			ps.add(cb.isFalse(root.get("deleted")));
			if (category != null && !category.isBlank() && !"전체".equals(category.trim())) {
				ps.add(cb.equal(root.get("category"), category.trim()));
			}
			if (q != null && !q.isBlank()) {
				ps.add(cb.like(cb.lower(root.get("name")), "%" + q.trim().toLowerCase() + "%"));
			}
			return cb.and(ps.toArray(new Predicate[0]));
		};
		Page<Product> result = productRepository.findAll(spec, PageRequest.of(p - 1, s, Sort.by("id").ascending()));
		return new ProductListResponse(result.getContent().stream().map(AdminProductDto::from).toList(),
				result.getNumber() + 1, s, result.getTotalElements(), Math.max(1, result.getTotalPages()),
				productRepository.countByDeletedFalseAndPublicYnTrue(), productRepository.countByDeletedFalse());
	}

	@Transactional(readOnly = true)
	public AdminProductDetail getAdminDetail(Long id) {
		Product p = requireProduct(id);
		return new AdminProductDetail(AdminProductDto.from(p), reviewService.reviewCount(p.getId()),
				reviewService.opinionCount(p.getId()));
	}

	@Transactional
	public AdminProductDto create(ProductRequest req, String actor) {
		if (req == null) {
			throw ApiException.badRequest("상품 정보를 입력하세요");
		}
		Product p = new Product();
		applyCommon(p, req, true);
		int initialStock = req.stock() == null ? 0 : req.stock();
		if (initialStock < 0) {
			throw ApiException.badRequest("재고 수량을 확인하세요");
		}
		p.setStock(0);
		p.setSalesCount(0);
		p.setRating(4.5);
		p.setLikes(0);
		LocalDateTime now = LocalDateTime.now();
		p.setCreatedAt(now);
		p.setUpdatedAt(now);
		productRepository.saveAndFlush(p);
		if (initialStock > 0) {
			stockService.apply(p.getId(), StockMovement.Type.INIT, initialStock, "", "상품 등록 초기 재고", actor);
		}
		dataVersion.bump();
		return AdminProductDto.from(requireProduct(p.getId()));
	}

	@Transactional
	public AdminProductDto update(Long id, ProductRequest req, String actor) {
		if (req == null) {
			throw ApiException.badRequest("상품 정보를 입력하세요");
		}
		Product p = requireProduct(id);
		applyCommon(p, req, false);
		p.setUpdatedAt(LocalDateTime.now());
		productRepository.save(p);
		if (req.stock() != null && req.stock() != p.getStock()) {
			if (req.stock() < 0) {
				throw ApiException.badRequest("재고 수량을 확인하세요");
			}
			int delta = req.stock() - p.getStock();
			stockService.apply(p.getId(), StockMovement.Type.ADJUST, delta, "", "상품 수정 폼 재고 변경", actor);
		}
		dataVersion.bump();
		return AdminProductDto.from(requireProduct(id));
	}

	@Transactional
	public AdminProductDto changeStatus(Long id, String statusLabel, String actor) {
		Status status = Status.fromLabel(statusLabel);
		if (status == null) {
			throw ApiException.badRequest("상태 값을 확인하세요");
		}
		Product p = requireProduct(id);
		p.setStatus(status);
		p.setUpdatedAt(LocalDateTime.now());
		productRepository.save(p);
		dataVersion.bump();
		return AdminProductDto.from(p);
	}

	/** Deletion is always a soft delete (status 취소 + deleted flag); history stays intact. */
	@Transactional
	public void softDelete(Long id, String actor) {
		Product p = requireProduct(id);
		p.setDeleted(true);
		p.setStatus(Status.DISCONTINUED);
		p.setUpdatedAt(LocalDateTime.now());
		productRepository.save(p);
		dataVersion.bump();
	}

	@Transactional(readOnly = true)
	public InventoryResponse inventory(String category, String q, int page, int size) {
		int s = Math.min(Math.max(1, size), 50);
		List<Product> all = productRepository.findAll((root, query, cb) -> {
			List<Predicate> ps = new ArrayList<>();
			ps.add(cb.isFalse(root.get("deleted")));
			if (category != null && !category.isBlank() && !"전체".equals(category.trim())) {
				ps.add(cb.equal(root.get("category"), category.trim()));
			}
			if (q != null && !q.isBlank()) {
				ps.add(cb.like(cb.lower(root.get("name")), "%" + q.trim().toLowerCase() + "%"));
			}
			return cb.and(ps.toArray(new Predicate[0]));
		}, Sort.by("id").ascending());
		long lowCount = productRepository.findByDeletedFalseOrderByIdAsc().stream()
				.filter(p -> p.getStock() < p.getSafetyStock()).count();
		List<Product> sorted = new ArrayList<>(all);
		sorted.sort(Comparator.comparingInt((Product p) -> p.getStock() - p.getSafetyStock())
				.thenComparing(Product::getId));
		int total = sorted.size();
		int totalPages = Math.max(1, (int) Math.ceil(total / (double) s));
		int p = Math.min(Math.max(1, page), totalPages);
		int from = Math.min((p - 1) * s, total);
		int to = Math.min(from + s, total);
		List<AdminProductDto> content = sorted.subList(from, to).stream().map(AdminProductDto::from).toList();
		return new InventoryResponse(content, p, s, total, totalPages, lowCount, productRepository.countByDeletedFalse());
	}

	@Transactional
	public AdminProductDto adjustStock(Long id, StockAdjustRequest req, String actor) {
		if (req == null) {
			throw ApiException.badRequest("재고 수량을 확인하세요");
		}
		Product p = requireProduct(id);
		Integer target;
		if (req.stock() != null) {
			target = req.stock();
		} else if (req.delta() != null) {
			target = p.getStock() + req.delta();
		} else {
			throw ApiException.badRequest("재고 수량을 확인하세요");
		}
		if (target < 0) {
			throw ApiException.badRequest("재고 수량을 확인하세요");
		}
		int delta = target - p.getStock();
		if (delta != 0) {
			String note = req.note() == null || req.note().isBlank() ? "관리자 재고 수정" : req.note().trim();
			stockService.apply(id, StockMovement.Type.ADJUST, delta, "", note, actor);
			dataVersion.bump();
		}
		return AdminProductDto.from(requireProduct(id));
	}

	@Transactional(readOnly = true)
	public PageResult<MovementDto> listMovements(String q, int page, int size) {
		int s = Math.min(Math.max(1, size), 50);
		int p = Math.max(1, page);
		String query = q == null ? "" : q.trim();
		Specification<StockMovement> spec = (root, cq, cb) -> {
			if (query.isEmpty()) {
				return cb.conjunction();
			}
			String like = "%" + query.toLowerCase() + "%";
			List<Predicate> or = new ArrayList<>();
			or.add(cb.like(cb.lower(root.get("productName")), like));
			or.add(cb.like(cb.lower(cb.coalesce(root.get("note"), "")), like));
			or.add(cb.like(cb.lower(cb.coalesce(root.get("refNo"), "")), like));
			Set<StockMovement.Type> matched = new HashSet<>();
			for (StockMovement.Type t : StockMovement.Type.values()) {
				if (t.getLabel().toLowerCase().contains(query.toLowerCase())) {
					matched.add(t);
				}
			}
			if (!matched.isEmpty()) {
				or.add(root.get("type").in(matched));
			}
			return cb.or(or.toArray(new Predicate[0]));
		};
		Page<StockMovement> result = stockMovementRepository.findAll(spec,
				PageRequest.of(p - 1, s, Sort.by(Sort.Order.desc("id"))));
		List<MovementDto> content = result.getContent().stream()
				.map(m -> new MovementDto(m.getId(), m.getProductId(), m.getProductName(), m.getType().getLabel(),
						m.getQty(), m.getBeforeQty(), m.getAfterQty(), m.getRefNo(), m.getNote(), m.getActor(),
						m.getCreatedAt().format(DATETIME)))
				.toList();
		return PageResult.of(content, result.getNumber() + 1, s, result.getTotalElements());
	}

	// ------------------------------------------------------------ helpers

	private Product requireProduct(Long id) {
		return productRepository.findByIdAndDeletedFalse(id)
				.orElseThrow(() -> ApiException.notFound("상품을 찾지 못했어요"));
	}

	private void applyCommon(Product p, ProductRequest req, boolean creating) {
		if (req.name() != null) {
			String name = req.name().trim();
			if (name.isEmpty()) {
				throw ApiException.badRequest("상품명을 입력하세요");
			}
			if (name.length() > 200) {
				name = name.substring(0, 200);
			}
			p.setName(name);
		} else if (creating) {
			throw ApiException.badRequest("상품명을 입력하세요");
		}
		if (req.category() != null) {
			String cat = req.category().trim();
			if (!CATEGORIES.contains(cat)) {
				throw ApiException.badRequest("분류는 조명·전기·철물 중에서 선택하세요");
			}
			p.setCategory(cat);
		} else if (creating) {
			throw ApiException.badRequest("분류를 선택하세요");
		}
		if (req.brand() != null) {
			p.setBrand(req.brand().trim().isEmpty() ? "NEON" : req.brand().trim());
		} else if (creating) {
			p.setBrand("NEON");
		}
		if (req.modelName() != null) {
			p.setModelName(req.modelName().trim());
		}
		if (req.spec() != null) {
			p.setSpec(req.spec().trim());
		}
		if (req.location() != null) {
			p.setLocation(req.location().trim());
		}
		if (req.unit() != null) {
			p.setUnit(req.unit().trim().isEmpty() ? "개" : req.unit().trim());
		} else if (creating) {
			p.setUnit("개");
		}
		if (req.price() != null) {
			if (req.price() < 0) {
				throw ApiException.badRequest("가격을 확인하세요");
			}
			p.setPrice(req.price());
		} else if (creating) {
			throw ApiException.badRequest("가격을 입력하세요");
		}
		if (req.safetyStock() != null) {
			if (req.safetyStock() < 0) {
				throw ApiException.badRequest("안전재고를 확인하세요");
			}
			p.setSafetyStock(req.safetyStock());
		} else if (creating) {
			p.setSafetyStock(settingsService.defaultSafetyStock());
		}
		if (req.supplier() != null) {
			p.setSupplier(req.supplier().trim());
		}
		if (req.leadTimeDays() != null) {
			if (req.leadTimeDays() < 0) {
				throw ApiException.badRequest("리드타임을 확인하세요");
			}
			p.setLeadTimeDays(req.leadTimeDays());
		}
		if (req.publicYn() != null) {
			p.setPublicYn(req.publicYn());
		} else if (creating) {
			p.setPublicYn(true);
		}
		if (req.status() != null) {
			Status status = Status.fromLabel(req.status());
			if (status == null) {
				throw ApiException.badRequest("상태 값을 확인하세요");
			}
			p.setStatus(status);
		} else if (creating) {
			p.setStatus(Status.ON_SALE);
		}
		if (req.description() != null) {
			p.setDescription(sanitizeHtml(req.description()));
		}
		if (req.images() != null && !req.images().isEmpty()) {
			List<String> cleaned = new ArrayList<>();
			for (String raw : req.images()) {
				String u = sanitizeImage(raw);
				if (u != null && !cleaned.contains(u) && cleaned.size() < 10) {
					cleaned.add(u);
				}
			}
			if (!cleaned.isEmpty()) {
				p.setImages(cleaned);
			}
		} else if (creating) {
			p.setImages(new ArrayList<>(List.of("/images/led-bulb.png")));
		}
	}

	public static String sanitizeHtml(String html) {
		if (html == null) {
			return "";
		}
		return Jsoup.clean(html, Safelist.relaxed().preserveRelativeLinks(true));
	}

	private static String sanitizeImage(String raw) {
		if (raw == null) {
			return null;
		}
		String u = raw.trim();
		if (u.isEmpty() || u.length() > 500) {
			return null;
		}
		if (u.startsWith("images/")) {
			u = "/" + u;
		}
		if (u.startsWith("/images/") || u.startsWith("/api/v1/files/") || u.startsWith("https://") || u.startsWith("http://")) {
			return u;
		}
		return null;
	}

}
