package com.neon.server.order;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.neon.server.order.OrderDtos.CalendarDay;
import com.neon.server.order.OrderDtos.CalendarResponse;
import com.neon.server.order.OrderDtos.DayEntry;
import com.neon.server.order.OrderDtos.DayResponse;
import com.neon.server.order.OrderDtos.OrderDto;
import com.neon.server.order.OrderDtos.OrderItemDto;

/**
 * Sales calendar rules (same as prototype):
 * - Revenue is recognized on the day a REAL order is DONE (doneAt date), plus deterministic DEMO sales seeded per day.
 * - REFUNDED / REFUND_REQUESTED / other states are not revenue.
 * - A selected day's list shows: delivered orders of that day + DEMO sales + REAL orders placed that day (any state).
 */
@Service
public class SalesService {

	private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("yyyy-MM-dd");
	private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");

	private final OrderRepository orderRepository;

	public SalesService(OrderRepository orderRepository) {
		this.orderRepository = orderRepository;
	}

	@Transactional(readOnly = true)
	public CalendarResponse calendar(int year, int month) {
		YearMonth ym = YearMonth.of(year, month);
		List<CalendarDay> days = new ArrayList<>();
		for (int d = 1; d <= ym.lengthOfMonth(); d++) {
			LocalDate date = ym.atDay(d);
			DayData data = dayData(date);
			days.add(new CalendarDay(date.format(DATE), d, data.count, data.total, data.stateCounts));
		}
		return new CalendarResponse(year, month, days);
	}

	@Transactional(readOnly = true)
	public DayResponse day(LocalDate date) {
		DayData data = dayData(date);
		return new DayResponse(date.format(DATE), data.count, data.total, data.entries);
	}

	@Transactional(readOnly = true)
	public long todayCount() {
		return dayData(LocalDate.now()).count;
	}

	@Transactional(readOnly = true)
	public long todayTotal() {
		return dayData(LocalDate.now()).total;
	}

	private record DayData(int count, long total, List<DayEntry> entries, Map<String, Integer> stateCounts) {
	}

	private DayData dayData(LocalDate date) {
		LocalDateTime from = date.atStartOfDay();
		LocalDateTime to = date.plusDays(1).atStartOfDay();

		// 1) Delivered (revenue recognized) — REAL orders with doneAt on this date + DEMO orders (DONE, doneAt = orderedAt).
		List<Order> delivered = orderRepository
				.findByStateAndDoneAtGreaterThanEqualAndDoneAtLessThanOrderByDoneAtAscIdAsc(Order.State.DONE, from, to);
		// 2) REAL orders placed on this date (any state).
		List<Order> placed = orderRepository
				.findBySourceAndOrderedAtGreaterThanEqualAndOrderedAtLessThanOrderByOrderedAtAscIdAsc(Order.Source.REAL,
						from, to);

		int count = delivered.size();
		long total = 0;
		Map<String, DayEntry> byNo = new LinkedHashMap<>();

		for (Order o : delivered) {
			total += o.getTotalAmount();
			LocalDateTime at = o.getDoneAt() == null ? o.getOrderedAt() : o.getDoneAt();
			byNo.put(o.getOrderNo(), new DayEntry(o.getOrderNo(), at.format(TIME), Order.State.DONE.getLabel(),
					itemDtos(o), o.getTotalAmount(), o.getSource() == Order.Source.REAL, o.getSource() == Order.Source.DEMO));
		}
		for (Order o : placed) {
			if (byNo.containsKey(o.getOrderNo())) {
				// ordered and delivered on the same day: keep the delivered entry (revenue state)
				continue;
			}
			byNo.put(o.getOrderNo(), new DayEntry(o.getOrderNo(), o.getOrderedAt().format(TIME), o.getState().getLabel(),
					itemDtos(o), o.getTotalAmount(), true, false));
		}

		List<DayEntry> entries = new ArrayList<>(byNo.values());
		entries.sort(Comparator.comparing(DayEntry::time, Comparator.nullsFirst(Comparator.naturalOrder()))
				.thenComparing(DayEntry::orderNo));

		Map<String, Integer> stateCounts = new LinkedHashMap<>();
		for (DayEntry e : entries) {
			stateCounts.merge(e.state(), 1, Integer::sum);
		}
		return new DayData(count, total, entries, stateCounts);
	}

	private static List<OrderItemDto> itemDtos(Order o) {
		return o.getItems().stream()
				.map(it -> new OrderItemDto(it.getProductId(), it.getProductName(), it.getQty(), it.getUnitPrice(),
						it.getLineAmount()))
				.toList();
	}

	public static OrderDto toDto(Order o) {
		LocalDateTime ordered = o.getOrderedAt();
		LocalDateTime done = o.getDoneAt();
		return new OrderDto(o.getOrderNo(), ordered.toLocalDate().format(DATE), ordered.format(TIME),
				o.getState().getLabel(), o.getUser() == null ? "-" : o.getUser().getUsername(), itemDtos(o),
				o.getTotalAmount(), done == null ? null : done.format(DATE), done == null ? null : done.format(TIME),
				o.getSource().name(), o.getSource() == Order.Source.DEMO);
	}

	public static String formatDate(LocalDate d) {
		return d.format(DATE);
	}

	public static String formatDateTime(LocalDateTime dt) {
		return dt == null ? "" : dt.toLocalDate().format(DATE) + " " + dt.toLocalTime().format(DateTimeFormatter.ofPattern("HH:mm"));
	}

	public static LocalTime parseTimeOrNoon(String hhmm) {
		try {
			return LocalTime.parse(hhmm);
		} catch (Exception e) {
			return LocalTime.NOON;
		}
	}
}
