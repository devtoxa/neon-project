package com.neon.server.product;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "products", indexes = {
		@Index(name = "idx_products_category", columnList = "category"),
		@Index(name = "idx_products_status", columnList = "status") })
@Getter
@Setter
@NoArgsConstructor
public class Product {

	public enum Status {
		ON_SALE("판매중"), SUSPENDED("중지"), DISCONTINUED("취소");

		private final String label;

		Status(String label) {
			this.label = label;
		}

		public String getLabel() {
			return label;
		}

		public static Status fromLabel(String label) {
			if (label == null) {
				return null;
			}
			for (Status s : values()) {
				if (s.label.equals(label.trim()) || s.name().equalsIgnoreCase(label.trim())) {
					return s;
				}
			}
			return null;
		}
	}

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 200)
	private String name;

	/** 조명 / 전기 / 철물 */
	@Column(nullable = false, length = 20)
	private String category;

	@Column(length = 60)
	private String brand;

	@Column(length = 100)
	private String modelName;

	@Column(length = 200)
	private String spec;

	@Column(length = 60)
	private String location;

	/** 개 / m / 롤 / 박스 / 세트 */
	@Column(length = 20)
	private String unit = "개";

	@Column(nullable = false)
	private int price;

	@Column(nullable = false)
	private int safetyStock;

	@Column(length = 100)
	private String supplier;

	@Column(nullable = false)
	private int leadTimeDays = 2;

	@Column(nullable = false)
	private boolean publicYn = true;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private Status status = Status.ON_SALE;

	/** Soft delete flag. Stock is never hard-deleted because movements/orders reference it. */
	@Column(nullable = false)
	private boolean deleted = false;

	/** Current stock. Only StockService may change this value, always with a StockMovement record. */
	@Column(nullable = false)
	private int stock = 0;

	@Column(nullable = false)
	private int salesCount = 0;

	@Column(nullable = false)
	private double rating = 4.5;

	@Column(nullable = false)
	private int likes = 0;

	@Column(columnDefinition = "LONGTEXT")
	private String description;

	@ElementCollection(fetch = FetchType.EAGER)
	@CollectionTable(name = "product_images", joinColumns = @JoinColumn(name = "product_id"))
	@OrderColumn(name = "sort_order")
	@Column(name = "url", length = 500)
	private List<String> images = new ArrayList<>();

	@Column(nullable = false)
	private LocalDateTime createdAt = LocalDateTime.now();

	@Column(nullable = false)
	private LocalDateTime updatedAt = LocalDateTime.now();

	@Version
	private long version;

	public boolean isPublicSellable() {
		return !deleted && publicYn && status == Status.ON_SALE;
	}

	public String getImageUrl() {
		return images == null || images.isEmpty() ? "/images/led-bulb.png" : images.get(0);
	}
}
