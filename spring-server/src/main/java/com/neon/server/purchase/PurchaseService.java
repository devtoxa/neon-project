package com.neon.server.purchase;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.neon.server.common.ApiException;
import com.neon.server.common.DataVersion;
import com.neon.server.common.PageResult;
import com.neon.server.forecast.ForecastDtos.NeedItem;
import com.neon.server.forecast.ForecastService;
import com.neon.server.product.Product;
import com.neon.server.product.ProductRepository;
import com.neon.server.product.StockMovement;
import com.neon.server.product.StockService;
import com.neon.server.purchase.PurchaseDtos.AutoOrderRequest;
import com.neon.server.purchase.PurchaseDtos.PurchaseDto;
import com.neon.server.purchase.PurchaseDtos.PurchaseItemDto;
import com.neon.server.settings.SettingsService;

@Service
public class PurchaseService {

	private static final DateTimeFormatter YMD = DateTimeFormatter.ofPattern("yyyyMMdd");
	private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("yyyy-MM-dd");
	private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");

	private final PurchaseRepository purchaseRepository;
	private final ProductRepository productRepository;
	private final ForecastService forecastService;
	private final SettingsService settingsService;
	private final StockService stockService;
	private final DataVersion dataVersion;

	public PurchaseService(PurchaseRepository purchaseRepository, ProductRepository productRepository,
			ForecastService forecastService, SettingsService settingsService, StockService stockService,
			DataVersion dataVersion) {
		this.purchaseRepository = purchaseRepository;
		this.productRepository = productRepository;
		this.forecastService = forecastService;
		this.settingsService = settingsService;
		this.stockService = stockService;
		this.dataVersion = dataVersion;
	}

	/**
	 * Auto order: selected (or all matching) candidates are ordered with their recommended quantity.
	 * Purchase quantity must be greater than 1, so a recommendation of 1 is ordered as 2.
	 * Stock is increased immediately (INBOUND movement) — there is no separate receiving step.
	 */
	@Transactional
	public synchronized PurchaseDto autoOrder(AutoOrderRequest req, String actor) {
		if (settingsService.isAutoOrderEnabled()) {
			throw ApiException.badRequest("자동발주가 켜져 있어 수동 발주를 사용할 수 없어요. 설정에서 자동발주를 끄면 사용할 수 있어요.");
		}
		if (!settingsService.isForecastEnabled()) {
			throw ApiException.badRequest("발주 추천이 꺼져 있어요");
		}
		String mode = req == null || req.mode() == null ? "ALL" : req.mode().trim().toUpperCase();
		List<NeedItem> candidates;
		if ("SELECTED".equals(mode)) {
			Set<Long> ids = new LinkedHashSet<>(req.productIds() == null ? List.of() : req.productIds());
			candidates = forecastService.allCandidates(null, null).stream().filter(c -> ids.contains(c.productId()))
					.toList();
			if (candidates.isEmpty()) {
				throw ApiException.badRequest("발주할 상품을 체크해 주세요");
			}
		} else {
			String category = req == null ? null : req.category();
			String q = req == null ? null : req.q();
			candidates = forecastService.allCandidates(category, q);
			if (candidates.isEmpty()) {
				throw ApiException.badRequest("발주할 상품이 없어요");
			}
		}

		Map<Long, Product> products = new HashMap<>();
		for (Product p : productRepository.findByDeletedFalseOrderByIdAsc()) {
			products.put(p.getId(), p);
		}

		LocalDateTime now = LocalDateTime.now();
		Purchase purchase = new Purchase();
		purchase.setPurchaseNo(nextPurchaseNo(now));
		purchase.setState("입고완료");
		purchase.setCreatedBy(actor);
		purchase.setNote("자동 발주");
		purchase.setCreatedAt(now);

		int total = 0;
		List<PurchaseItem> created = new ArrayList<>();
		for (NeedItem c : candidates) {
			Product p = products.get(c.productId());
			if (p == null) {
				continue;
			}
			int qty = Math.max(2, c.recommendedQty());
			PurchaseItem item = new PurchaseItem(p.getId(), p.getName(), qty, p.getPrice(), false);
			purchase.addItem(item);
			created.add(item);
			total += qty * p.getPrice();
		}
		if (created.isEmpty()) {
			throw ApiException.badRequest("발주할 상품이 없어요");
		}
		purchase.setTotalAmount(total);
		purchaseRepository.saveAndFlush(purchase);

		for (PurchaseItem item : created) {
			stockService.apply(item.getProductId(), StockMovement.Type.INBOUND, item.getQty(), purchase.getPurchaseNo(),
					"자동 발주", actor);
		}
		dataVersion.bump();
		return toDto(purchase);
	}

	@Transactional(readOnly = true)
	public PageResult<PurchaseDto> list(String q, int page, int size) {
		int s = Math.min(Math.max(1, size), 50);
		int p = Math.max(1, page);
		String query = q == null ? "" : q.trim();
		Page<Purchase> result = purchaseRepository.search(query,
				PageRequest.of(p - 1, s, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
		List<PurchaseDto> content = result.getContent().stream().map(this::toDto).toList();
		return PageResult.of(content, p, s, result.getTotalElements());
	}

	@Transactional(readOnly = true)
	public PurchaseDto get(String purchaseNo) {
		return purchaseRepository.findWithItemsByPurchaseNo(purchaseNo).map(this::toDto)
				.orElseThrow(() -> ApiException.notFound("발주 기록을 찾지 못했어요"));
	}

	private String nextPurchaseNo(LocalDateTime now) {
		String prefix = now.format(YMD) + "-";
		int next = purchaseRepository.findTopByPurchaseNoStartingWithOrderByPurchaseNoDesc(prefix).map(p -> {
			try {
				return Integer.parseInt(p.getPurchaseNo().substring(prefix.length())) + 1;
			} catch (Exception e) {
				return 1;
			}
		}).orElse(1);
		return prefix + String.format("%04d", next);
	}

	private PurchaseDto toDto(Purchase p) {
		List<PurchaseItemDto> items = p.getItems().stream()
				.map(i -> new PurchaseItemDto(i.getProductId(), i.getProductName(), i.getQty(), i.getUnitPrice(),
						i.getLineAmount(), i.isNew()))
				.toList();
		return new PurchaseDto(p.getPurchaseNo(), p.getCreatedAt().format(DATE), p.getCreatedAt().format(TIME),
				p.getState(), p.getTotalAmount(), p.getCreatedBy() == null ? "admin" : p.getCreatedBy(), items);
	}
}
