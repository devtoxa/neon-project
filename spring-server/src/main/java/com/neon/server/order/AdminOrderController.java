package com.neon.server.order;

import java.time.LocalDate;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.neon.server.common.PageResult;
import com.neon.server.order.OrderDtos.CalendarResponse;
import com.neon.server.order.OrderDtos.DayResponse;
import com.neon.server.order.OrderDtos.OrderDto;
import com.neon.server.order.OrderDtos.StatusRequest;
import com.neon.server.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasAnyRole('OWNER','STAFF')")
public class AdminOrderController {

	private final OrderService orderService;
	private final SalesService salesService;
	private final CurrentUser currentUser;

	public AdminOrderController(OrderService orderService, SalesService salesService, CurrentUser currentUser) {
		this.orderService = orderService;
		this.salesService = salesService;
		this.currentUser = currentUser;
	}

	@GetMapping("/orders")
	public PageResult<OrderDto> orders(@RequestParam(defaultValue = "1") int page,
			@RequestParam(defaultValue = "5") int size) {
		return orderService.listRealOrders(page, size);
	}

	@PatchMapping("/orders/{orderNo}/status")
	public OrderDto changeStatus(@PathVariable String orderNo, @RequestBody StatusRequest req) {
		return orderService.changeStatus(orderNo, req.state(), currentUser.require().getUsername());
	}

	@GetMapping("/sales/calendar")
	public CalendarResponse calendar(@RequestParam int year, @RequestParam int month) {
		return salesService.calendar(year, month);
	}

	@GetMapping("/sales/day")
	public DayResponse day(@RequestParam String date) {
		return salesService.day(LocalDate.parse(date));
	}
}
