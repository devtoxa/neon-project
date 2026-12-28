package com.neon.server.common;

import java.util.concurrent.atomic.AtomicLong;

import org.springframework.stereotype.Component;

/** Bumped whenever products, stock, orders or forecast settings change, to invalidate forecast caches. */
@Component
public class DataVersion {

	private final AtomicLong version = new AtomicLong();

	public long get() {
		return version.get();
	}

	public void bump() {
		version.incrementAndGet();
	}
}
