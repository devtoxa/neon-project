package com.neon.server.review;

public class ReviewDtos {

	public record ReviewDto(Long id, Long productId, String productName, String productImage, int rating, String body,
			String author, String createdAt, boolean mine) {
	}

	public record OpinionDto(Long id, Long productId, String author, String body, String createdAt, boolean mine) {
	}

	public record ReviewRequest(Long productId, Integer rating, String body) {
	}

	public record OpinionRequest(String body) {
	}
}
