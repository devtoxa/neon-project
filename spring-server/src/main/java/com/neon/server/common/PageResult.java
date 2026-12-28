package com.neon.server.common;

import java.util.List;

/** 1-based page response used by every list endpoint. */
public record PageResult<T>(List<T> content, int page, int size, long total, int totalPages) {

	public static <T> PageResult<T> of(List<T> content, int page, int size, long total) {
		int totalPages = (int) Math.max(1, Math.ceil((double) total / Math.max(1, size)));
		int safePage = Math.min(Math.max(1, page), totalPages);
		return new PageResult<>(content, safePage, size, total, totalPages);
	}
}
