package com.neon.server.order;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import com.neon.server.user.User;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "orders", indexes = {
		@Index(name = "idx_orders_order_no", columnList = "order_no", unique = true),
		@Index(name = "idx_orders_state", columnList = "state"),
		@Index(name = "idx_orders_ordered_at", columnList = "ordered_at") })
@Getter
@Setter
@NoArgsConstructor
public class Order {

	public enum State {
		RECEIVED("접수"), PREPARING("준비 중"), SHIPPING("배송 중"), DONE("배송 완료"), REFUND_REQUESTED("환불요청"),
		REFUNDED("환불완료"), CANCELLED("취소");

		private final String label;

		State(String label) {
			this.label = label;
		}

		public String getLabel() {
			return label;
		}

		public static State fromLabel(String label) {
			if (label == null) {
				return null;
			}
			for (State s : values()) {
				if (s.label.equals(label.trim()) || s.name().equalsIgnoreCase(label.trim())) {
					return s;
				}
			}
			return null;
		}
	}

	public enum Source {
		REAL, DEMO
	}

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "order_no", nullable = false, unique = true, length = 40)
	private String orderNo;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "user_id")
	private User user;

	@Column(length = 30)
	private String customerName;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private State state = State.RECEIVED;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
	private Source source = Source.REAL;

	@Column(nullable = false)
	private int totalAmount;

	@Column(nullable = false)
	private LocalDateTime orderedAt = LocalDateTime.now();

	private LocalDateTime doneAt;

	private LocalDateTime refundedAt;

	@Column(nullable = false)
	private boolean stockRestored = false;

	@OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
	private List<OrderItem> items = new ArrayList<>();

	public void addItem(OrderItem item) {
		item.setOrder(this);
		items.add(item);
	}
}
