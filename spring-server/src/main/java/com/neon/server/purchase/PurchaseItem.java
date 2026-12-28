package com.neon.server.purchase;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "purchase_items", indexes = { @Index(name = "idx_purchase_items_purchase", columnList = "purchase_id") })
@Getter
@Setter
@NoArgsConstructor
public class PurchaseItem {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "purchase_id", nullable = false)
	private Purchase purchase;

	@Column(name = "product_id")
	private Long productId;

	@Column(nullable = false, length = 200)
	private String productName;

	@Column(nullable = false)
	private int qty;

	@Column(nullable = false)
	private int unitPrice;

	@Column(nullable = false)
	private boolean isNew = false;

	public PurchaseItem(Long productId, String productName, int qty, int unitPrice, boolean isNew) {
		this.productId = productId;
		this.productName = productName;
		this.qty = qty;
		this.unitPrice = unitPrice;
		this.isNew = isNew;
	}

	public int getLineAmount() {
		return qty * unitPrice;
	}
}
