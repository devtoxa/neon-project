package com.neon.server.order;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.neon.server.order.OrderDtos.CreateOrderRequest;
import com.neon.server.order.OrderDtos.OrderDto;
import com.neon.server.security.CurrentUser;
import com.neon.server.user.User;

@RestController
@RequestMapping("/api/v1/shop")
public class ShopOrderController {

	private final OrderService orderService;
	private final CurrentUser currentUser;

	public ShopOrderController(OrderService orderService, CurrentUser currentUser) {
		this.orderService = orderService;
		this.currentUser = currentUser;
	}

	@PostMapping("/orders")
	public OrderDto createOrder(@RequestBody CreateOrderRequest req) {
		User user = currentUser.require();
		return orderService.createOrder(user, req);
	}

	@GetMapping("/orders/me")
	public List<OrderDto> myOrders() {
		User user = currentUser.require();
		return orderService.myOrders(user.getId());
	}

	@PostMapping("/orders/{orderNo}/refund")
	@PreAuthorize("hasRole('USER')")
	public OrderDto requestRefund(@PathVariable String orderNo) {
		User user = currentUser.require();
		return orderService.requestRefund(user.getId(), orderNo);
	}
}
