package com.neon.server.purchase;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "purchases", indexes = { @Index(name = "idx_purchases_purchase_no", columnList = "purchase_no", unique = true) })
@Getter
@Setter
@NoArgsConstructor
public class Purchase {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "purchase_no", nullable = false, unique = true, length = 40)
	private String purchaseNo;

	@Column(nullable = false, length = 20)
	private String state = "입고완료";

	@Column(nullable = false)
	private int totalAmount;

	@Column(length = 200)
	private String note;

	@Column(length = 60)
	private String createdBy;

	@Column(nullable = false)
	private LocalDateTime createdAt = LocalDateTime.now();

	@OneToMany(mappedBy = "purchase", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
	private List<PurchaseItem> items = new ArrayList<>();

	public void addItem(PurchaseItem item) {
		item.setPurchase(this);
		items.add(item);
	}
}
