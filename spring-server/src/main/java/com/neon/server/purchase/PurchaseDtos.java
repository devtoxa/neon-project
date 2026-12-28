package com.neon.server.purchase;

import java.util.List;

public class PurchaseDtos {

	public record AutoOrderRequest(String mode, List<Long> productIds, String category, String q) {
	}

	public record PurchaseItemDto(Long productId, String name, int qty, int price, int lineAmount, boolean isNew) {
	}

	public record PurchaseDto(String purchaseNo, String date, String time, String state, int total, String actor,
			List<PurchaseItemDto> items) {
	}
}
