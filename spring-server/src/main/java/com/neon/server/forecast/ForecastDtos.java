package com.neon.server.forecast;

import java.util.List;

public class ForecastDtos {

	public record ForecastInput(Long productId, String name, String category, int stock, int safetyStock, int price,
			List<Integer> dailySales) {
	}

	public record ForecastBatchRequest(String today, int horizonDays, int displayDays, double alpha, int window,
			int backtestDays, List<ForecastInput> products) {
	}

	public record ForecastResult(Long productId, String model, double wape, double daily, int ma7, int es7, int m1,
			int p1, int m7, int p7, int m30, int p30, int forecast1, int forecast7, int forecast30,
			int recommendedOrderQty, String direction, double maWape, double esWape) {
	}

	public record ForecastBatchResponse(String source, List<ForecastResult> results) {
	}

	public record NeedItem(Long productId, String name, String category, int stock, int safetyStock,
			int recommendedQty, boolean lowStock, String badge) {
	}

	public record OverviewItem(Long productId, String name, String category, int stock, int safetyStock, int price,
			int m30, int m7, int m1, int p1, int p7, int p30, int recommendedOrderQty, String model, double wape,
			String direction, List<Integer> trend, boolean lowStock) {
	}

	public record OverviewResponse(boolean forecastEnabled, String today, String source, List<OverviewItem> products) {
	}

	public record CandidatePage(boolean forecastEnabled, List<NeedItem> content, int page, int size, long total,
			int totalPages) {
	}

	public record TopProduct(Long id, String name, int salesCount) {
	}

	/** Product snapshot passed to the AI chatbot so price/stock numbers always come from the real DB. */
	public record ChatProduct(Long productId, String name, String category, String brand, String spec, int price,
			int stock, double rating, boolean onSale) {
	}
}
