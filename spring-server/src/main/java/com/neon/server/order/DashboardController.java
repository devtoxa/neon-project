package com.neon.server.order;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.neon.server.common.PageResult;
import com.neon.server.forecast.ForecastDtos.CandidatePage;
import com.neon.server.forecast.ForecastDtos.NeedItem;
import com.neon.server.forecast.ForecastService;
import com.neon.server.inquiry.Inquiry;
import com.neon.server.inquiry.InquiryRepository;
import com.neon.server.order.OrderDtos.DashboardResponse;
import com.neon.server.order.OrderDtos.DayResponse;
import com.neon.server.order.OrderDtos.TopProduct;
import com.neon.server.product.Product;
import com.neon.server.product.ProductRepository;

@RestController
@RequestMapping("/api/v1/admin/stats")
@PreAuthorize("hasAnyRole('OWNER','STAFF')")
public class DashboardController {

	private final SalesService salesService;
	private final ForecastService forecastService;
	private final InquiryRepository inquiryRepository;
	private final ProductRepository productRepository;
	private final OrderService orderService;

	public DashboardController(SalesService salesService, ForecastService forecastService,
			InquiryRepository inquiryRepository, ProductRepository productRepository, OrderService orderService) {
		this.salesService = salesService;
		this.forecastService = forecastService;
		this.inquiryRepository = inquiryRepository;
		this.productRepository = productRepository;
		this.orderService = orderService;
	}

	@GetMapping("/dashboard")
	public DashboardResponse dashboard(@RequestParam(defaultValue = "1") int page,
			@RequestParam(defaultValue = "1") int needPage) {
		DayResponse today = salesService.day(LocalDate.now());
		CandidatePage need = forecastService.getCandidates(null, null, needPage, 5);
		PageResult<NeedItem> needOrders = PageResult.of(need.content(), need.page(), need.size(), need.total());
		List<TopProduct> top = productRepository.findByDeletedFalseOrderByIdAsc().stream()
				.sorted(Comparator.comparingInt(Product::getSalesCount).reversed().thenComparing(Product::getId))
				.limit(5).map(p -> new TopProduct(p.getId(), p.getName(), p.getSalesCount())).toList();
		long waiting = inquiryRepository.countByStatusNot(Inquiry.Status.RESOLVED);
		return new DashboardResponse(today.date(), today.count(), today.total(), need.total(), waiting,
				orderService.listRealOrders(page, 5), top, needOrders);
	}
}
