package com.neon.server.inquiry;

import java.time.LocalDateTime;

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
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "inquiry_replies", indexes = { @Index(name = "idx_inquiry_replies_inquiry", columnList = "inquiry_id") })
@Getter
@Setter
@NoArgsConstructor
public class InquiryReply {

	public enum AuthorRole {
		ADMIN, USER
	}

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "inquiry_id", nullable = false)
	private Inquiry inquiry;

	@Column(nullable = false, length = 30)
	private String authorName;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
	private AuthorRole authorRole = AuthorRole.ADMIN;

	@Column(nullable = false, length = 2000)
	private String body;

	@Column(nullable = false)
	private LocalDateTime createdAt = LocalDateTime.now();
}
