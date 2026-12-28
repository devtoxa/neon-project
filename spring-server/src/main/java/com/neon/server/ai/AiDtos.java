package com.neon.server.ai;

import java.util.List;

import com.neon.server.forecast.ForecastDtos.ChatProduct;

public class AiDtos {

	public record Candidate(Long productId, String name, String category, int price, String text) {
	}

	public record RecommendRequest(Long productId, String text, int limit, List<Candidate> candidates) {
	}

	public record RecommendItem(Long productId, double score, String reason) {
	}

	public record RecommendResponse(List<RecommendItem> items, String source) {
	}

	public record ChatSource(String title, String section) {
	}

	public record ChatRequest(String message, String userName, List<ChatProduct> products) {
	}

	public record ChatResponse(String answer, List<ChatSource> sources, boolean grounded, String model) {
	}
}
