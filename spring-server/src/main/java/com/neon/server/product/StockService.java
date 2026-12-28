package com.neon.server.product;

import java.time.LocalDateTime;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.neon.server.common.ApiException;
import com.neon.server.common.DataVersion;
import com.neon.server.user.User;

/**
 * The single place that may change product stock. Every change writes a stock_movements row
 * and stock can never become negative.
 */
@Service
public class StockService {

	private final ProductRepository productRepository;
	private final StockMovementRepository stockMovementRepository;
	private final DataVersion dataVersion;

	public StockService(ProductRepository productRepository, StockMovementRepository stockMovementRepository,
			DataVersion dataVersion) {
		this.productRepository = productRepository;
		this.stockMovementRepository = stockMovementRepository;
		this.dataVersion = dataVersion;
	}

	@Transactional
	public StockMovement apply(Long productId, StockMovement.Type type, int qty, String refNo, String note, String actor) {
		if (qty == 0) {
			throw ApiException.badRequest("수량이 올바르지 않아요");
		}
		Product product = productRepository.findByIdForUpdate(productId)
				.orElseThrow(() -> ApiException.notFound("상품을 찾지 못했어요"));
		int before = product.getStock();
		long after = (long) before + qty;
		if (after < 0) {
			throw ApiException.badRequest(product.getName() + " 재고가 부족해요 (현재 " + before + "개)");
		}
		if (after > 100_000_000L) {
			throw ApiException.badRequest("재고 수량이 너무 커요");
		}
		product.setStock((int) after);
		product.setUpdatedAt(LocalDateTime.now());

		StockMovement mv = new StockMovement();
		mv.setProductId(product.getId());
		mv.setProductName(product.getName());
		mv.setType(type);
		mv.setQty(qty);
		mv.setBeforeQty(before);
		mv.setAfterQty((int) after);
		mv.setRefNo(refNo == null ? "" : refNo);
		mv.setNote(note == null ? "" : note);
		mv.setActor(actor == null ? "system" : actor);
		mv.setCreatedAt(LocalDateTime.now());
		stockMovementRepository.save(mv);
		dataVersion.bump();
		return mv;
	}

	public static String actorName(User user) {
		return user == null ? "system" : user.getUsername();
	}
}
