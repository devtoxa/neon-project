package com.neon.server.order;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.neon.server.common.ApiException;
import com.neon.server.common.DataVersion;
import com.neon.server.common.PageResult;
import com.neon.server.order.Order.State;
import com.neon.server.order.OrderDtos.CreateOrderRequest;
import com.neon.server.order.OrderDtos.OrderDto;
import com.neon.server.product.Product;
import com.neon.server.product.ProductRepository;
import com.neon.server.product.StockMovement;
import com.neon.server.product.StockService;
import com.neon.server.user.User;

@Service
public class OrderService {

	private static final DateTimeFormatter YMD = DateTimeFormatter.ofPattern("yyyyMMdd");

	private final OrderRepository orderRepository;
	private final ProductRepository productRepository;
	private final StockService stockService;
	private final DataVersion dataVersion;

	public OrderService(OrderRepository orderRepository, ProductRepository productRepository, StockService stockService,
			DataVersion dataVersion) {
		this.orderRepository = orderRepository;
		this.productRepository = productRepository;
		this.stockService = stockService;
		this.dataVersion = dataVersion;
	}

	// ------------------------------------------------------------ customer

	@Transactional
	public synchronized OrderDto createOrder(User user, CreateOrderRequest req) {
		if (req == null || req.items() == null || req.items().isEmpty()) {
			throw ApiException.badRequest("주문할 상품이 없어요");
		}
		Map<Long, Integer> qtyByProduct = new LinkedHashMap<>();
		for (CreateOrderRequest.ItemRequest it : req.items()) {
			if (it == null || it.productId() == null || it.qty() == null || it.qty() < 1) {
				throw ApiException.badRequest("수량이 올바르지 않아요");
			}
			qtyByProduct.merge(it.productId(), it.qty(), Integer::sum);
		}

		// Lock products in ascending id order to avoid deadlocks between concurrent orders.
		List<Long> sortedIds = new ArrayList<>(qtyByProduct.keySet());
		Collections.sort(sortedIds);
		for (Long pid : sortedIds) {
			productRepository.findByIdForUpdate(pid).orElseThrow(() -> ApiException.badRequest("구매할 수 없는 상품이에요"));
		}

		String orderNo = nextOrderNo();
		LocalDateTime now = LocalDateTime.now();
		Order order = new Order();
		order.setOrderNo(orderNo);
		order.setUser(user);
		order.setCustomerName(user.getNickname());
		order.setState(State.RECEIVED);
		order.setSource(Order.Source.REAL);
		order.setOrderedAt(now);

		int total = 0;
		for (Map.Entry<Long, Integer> e : qtyByProduct.entrySet()) {
			Product product = productRepository.findById(e.getKey())
					.orElseThrow(() -> ApiException.badRequest("구매할 수 없는 상품이에요"));
			int qty = e.getValue();
			if (!product.isPublicSellable()) {
				throw ApiException.badRequest("구매할 수 없는 상품이에요: " + product.getName());
			}
			if (product.getStock() < qty) {
				throw ApiException.badRequest(product.getName() + " 재고가 부족해요 (현재 " + product.getStock() + "개)");
			}
			stockService.apply(product.getId(), StockMovement.Type.SHOP_SALE, -qty, orderNo, "온라인 주문",
					user.getUsername());
			product.setSalesCount(product.getSalesCount() + qty);
			productRepository.save(product);

			order.addItem(new OrderItem(product.getId(), product.getName(), qty, product.getPrice()));
			total += qty * product.getPrice();
		}
		order.setTotalAmount(total);
		orderRepository.save(order);
		dataVersion.bump();
		return SalesService.toDto(order);
	}

	@Transactional(readOnly = true)
	public List<OrderDto> myOrders(Long userId) {
		return orderRepository.findByUserIdAndSourceOrderByOrderedAtDescIdDesc(userId, Order.Source.REAL).stream()
				.map(SalesService::toDto).toList();
	}

	@Transactional
	public OrderDto requestRefund(Long userId, String orderNo) {
		Order order = orderRepository.findWithItemsByOrderNo(orderNo)
				.orElseThrow(() -> ApiException.notFound("주문을 찾지 못했어요"));
		if (order.getSource() != Order.Source.REAL || order.getUser() == null || !order.getUser().getId().equals(userId)) {
			throw ApiException.forbidden("본인 주문만 환불을 신청할 수 있어요");
		}
		if (order.getState() == State.REFUND_REQUESTED || order.getState() == State.REFUNDED
				|| order.getState() == State.CANCELLED) {
			throw ApiException.badRequest("환불을 신청할 수 없는 상태예요");
		}
		order.setState(State.REFUND_REQUESTED);
		orderRepository.save(order);
		return SalesService.toDto(order);
	}

	// --------------------------------------------------------------- admin

	@Transactional(readOnly = true)
	public PageResult<OrderDto> listRealOrders(int page, int size) {
		int p = Math.max(1, page);
		int s = Math.min(Math.max(1, size), 100);
		Page<Order> result = orderRepository.findBySource(Order.Source.REAL,
				PageRequest.of(p - 1, s, Sort.by(Sort.Order.desc("orderedAt"), Sort.Order.desc("id"))));
		List<OrderDto> content = result.getContent().stream().map(SalesService::toDto).toList();
		return PageResult.of(content, p, s, result.getTotalElements());
	}

	@Transactional
	public OrderDto changeStatus(String orderNo, String stateLabel, String actor) {
		Order order = orderRepository.findWithItemsByOrderNo(orderNo)
				.orElseThrow(() -> ApiException.notFound("주문을 찾지 못했어요"));
		if (order.getSource() == Order.Source.DEMO) {
			throw ApiException.badRequest("데모 판매 기록은 상태를 변경할 수 없어요");
		}
		State target = State.fromLabel(stateLabel);
		if (target == null) {
			throw ApiException.badRequest("상태 값을 확인하세요");
		}
		if (order.getState() == target) {
			return SalesService.toDto(order);
		}
		if (order.getState() == State.REFUNDED || order.getState() == State.CANCELLED) {
			throw ApiException.badRequest("이미 종료된 주문은 상태를 변경할 수 없어요");
		}
		LocalDateTime now = LocalDateTime.now();
		if (target == State.REFUNDED || target == State.CANCELLED) {
			restoreStock(order, target == State.REFUNDED ? "환불 복원" : "주문 취소 복원", actor);
			order.setRefundedAt(now);
		}
		if (target == State.DONE) {
			// Revenue is recognized at the moment an order first becomes 배송 완료 (doneAt).
			order.setDoneAt(now);
		}
		order.setState(target);
		orderRepository.save(order);
		dataVersion.bump();
		return SalesService.toDto(order);
	}

	private void restoreStock(Order order, String note, String actor) {
		if (order.isStockRestored()) {
			return;
		}
		for (OrderItem it : order.getItems()) {
			if (it.getProductId() == null) {
				continue;
			}
			Product product = productRepository.findById(it.getProductId()).orElse(null);
			if (product == null) {
				continue;
			}
			stockService.apply(product.getId(), StockMovement.Type.SHOP_REFUND, it.getQty(), order.getOrderNo(), note,
					actor);
			product.setSalesCount(Math.max(0, product.getSalesCount() - it.getQty()));
			productRepository.save(product);
		}
		order.setStockRestored(true);
	}

	private String nextOrderNo() {
		String datePart = LocalDateTime.now().format(YMD);
		String prefix = datePart + "-";
		int next = orderRepository.findTopByOrderNoStartingWithOrderByOrderNoDesc(prefix)
				.map(o -> {
					try {
						return Integer.parseInt(o.getOrderNo().substring(prefix.length())) + 1;
					} catch (Exception e) {
						return 1;
					}
				})
				.orElse(1);
		return prefix + String.format("%04d", next);
	}
}
