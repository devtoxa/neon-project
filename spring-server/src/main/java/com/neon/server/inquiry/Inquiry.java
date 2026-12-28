package com.neon.server.inquiry;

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
@Table(name = "inquiries", indexes = { @Index(name = "idx_inquiries_user", columnList = "user_id") })
@Getter
@Setter
@NoArgsConstructor
public class Inquiry {

	public enum Status {
		IN_PROGRESS("답변중"), RESOLVED("해결됨");

		private final String label;

		Status(String label) {
			this.label = label;
		}

		public String getLabel() {
			return label;
		}
	}

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "user_id")
	private User user;

	@Column(nullable = false, length = 30)
	private String customerName;

	/** Username snapshot at the time of writing (seed data may reference demo uids without a user row). */
	@Column(length = 30)
	private String customerUid;

	@Column(length = 20)
	private String phone;

	@Column(nullable = false, length = 200)
	private String title;

	@Column(nullable = false, columnDefinition = "TEXT")
	private String body;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private Status status = Status.IN_PROGRESS;

	@Column(nullable = false)
	private LocalDateTime createdAt = LocalDateTime.now();

	@Column(nullable = false)
	private LocalDateTime updatedAt = LocalDateTime.now();

	@OneToMany(mappedBy = "inquiry", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
	private List<InquiryReply> replies = new ArrayList<>();

	public void addReply(InquiryReply reply) {
		reply.setInquiry(this);
		replies.add(reply);
	}
}
