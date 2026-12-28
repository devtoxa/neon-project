package com.neon.server.forecast;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.neon.server.forecast.ForecastDtos.CandidatePage;
import com.neon.server.forecast.ForecastDtos.OverviewResponse;
import com.neon.server.purchase.PurchaseDtos.AutoOrderRequest;
import com.neon.server.purchase.PurchaseDtos.PurchaseDto;
import com.neon.server.purchase.PurchaseService;
import com.neon.server.common.PageResult;
import com.neon.server.security.CurrentUser;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.PathVariable;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasAnyRole('OWNER','STAFF')")
public class ForecastController {

	private final ForecastService forecastService;
	private final PurchaseService purchaseService;
	private final CurrentUser currentUser;

	public ForecastController(ForecastService forecastService, PurchaseService purchaseService, CurrentUser currentUser) {
		this.forecastService = forecastService;
		this.purchaseService = purchaseService;
		this.currentUser = currentUser;
	}

	@GetMapping("/forecast/overview")
	public OverviewResponse overview() {
		return forecastService.getOverview();
	}

	@GetMapping("/forecast/candidates")
	public CandidatePage candidates(@RequestParam(required = false) String category,
			@RequestParam(required = false) String q, @RequestParam(defaultValue = "1") int page,
			@RequestParam(defaultValue = "5") int size) {
		return forecastService.getCandidates(category, q, page, size);
	}

	@PostMapping("/purchases/auto-order")
	public PurchaseDto autoOrder(@RequestBody AutoOrderRequest req) {
		return purchaseService.autoOrder(req, currentUser.require().getUsername());
	}

	@GetMapping("/purchases")
	public PageResult<PurchaseDto> purchases(@RequestParam(defaultValue = "") String q,
			@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "5") int size) {
		return purchaseService.list(q, page, size);
	}

	@GetMapping("/purchases/{purchaseNo}")
	public PurchaseDto purchase(@PathVariable String purchaseNo) {
		return purchaseService.get(purchaseNo);
	}
}
