package com.neon.server.review;

import java.time.LocalDateTime;

import com.neon.server.user.User;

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
@Table(name = "opinions", indexes = { @Index(name = "idx_opinions_product", columnList = "product_id") })
@Getter
@Setter
@NoArgsConstructor
public class Opinion {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "product_id", nullable = false)
	private Long productId;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false)
	private User user;

	@Column(nullable = false, length = 30)
	private String authorName;

	@Column(nullable = false, length = 1000)
	private String body;

	@Column(nullable = false)
	private boolean active = true;

	@Column(nullable = false)
	private LocalDateTime createdAt = LocalDateTime.now();
}
