package com.neon.server.product;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "stock_movements", indexes = {
		@Index(name = "idx_stock_movements_product", columnList = "product_id"),
		@Index(name = "idx_stock_movements_created", columnList = "created_at") })
@Getter
@Setter
@NoArgsConstructor
public class StockMovement {

	public enum Type {
		INIT("초기재고"), SHOP_SALE("판매출고"), SHOP_CANCEL("판매취소"), SHOP_REFUND("환불복원"), INBOUND("발주입고"),
		ADJUST("수동조정");

		private final String label;

		Type(String label) {
			this.label = label;
		}

		public String getLabel() {
			return label;
		}
	}

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "product_id", nullable = false)
	private Long productId;

	@Column(nullable = false, length = 200)
	private String productName;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private Type type;

	@Column(nullable = false)
	private int qty;

	@Column(nullable = false)
	private int beforeQty;

	@Column(nullable = false)
	private int afterQty;

	@Column(length = 60)
	private String refNo;

	@Column(length = 300)
	private String note;

	@Column(length = 60)
	private String actor;

	@Column(name = "created_at", nullable = false)
	private LocalDateTime createdAt = LocalDateTime.now();
}
