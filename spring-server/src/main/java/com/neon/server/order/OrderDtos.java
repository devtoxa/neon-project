package com.neon.server.order;

import java.util.List;
import java.util.Map;

import com.neon.server.common.PageResult;
import com.neon.server.forecast.ForecastDtos.NeedItem;

public class OrderDtos {

	public record OrderItemDto(Long productId, String name, int qty, int price, int lineAmount) {
	}

	public record OrderDto(String orderNo, String date, String time, String state, String uid, List<OrderItemDto> items,
			int total, String doneDate, String doneAt, String source, boolean demo) {
	}

	public record CreateOrderRequest(List<ItemRequest> items) {
		public record ItemRequest(Long productId, Integer qty) {
		}
	}

	public record StatusRequest(String state) {
	}

	public record CalendarDay(String date, int day, int count, long total, Map<String, Integer> stateCounts) {
	}

	public record CalendarResponse(int year, int month, List<CalendarDay> days) {
	}

	public record DayEntry(String orderNo, String time, String state, List<OrderItemDto> items, int total,
			boolean real, boolean demo) {
	}

	public record DayResponse(String date, int count, long total, List<DayEntry> entries) {
	}

	public record TopProduct(Long id, String name, int salesCount) {
	}

	public record DashboardResponse(String today, int todayCount, long todayTotal, long needOrderCount,
			long waitingInquiryCount, PageResult<OrderDto> recentOrders, List<TopProduct> topProducts,
			PageResult<NeedItem> needOrders) {
	}
}
