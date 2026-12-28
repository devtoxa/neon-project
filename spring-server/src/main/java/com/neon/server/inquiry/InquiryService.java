package com.neon.server.inquiry;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.neon.server.common.ApiException;
import com.neon.server.common.PageResult;
import com.neon.server.inquiry.Inquiry.Status;
import com.neon.server.user.User;

@Service
public class InquiryService {

	private static final DateTimeFormatter DATETIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

	public record InquirySummary(Long id, String title, String customer, String uid, String date, String status) {
	}

	public record ReplyDto(Long id, String who, String body, String date, boolean admin) {
	}

	public record InquiryDetail(Long id, String title, String customer, String uid, String phone, String date,
			String status, String body, List<ReplyDto> replies, boolean mine, boolean resolved) {
	}

	public record CreateInquiryRequest(String title, String body) {
	}

	public record ReplyRequest(String body) {
	}

	private final InquiryRepository inquiryRepository;

	public InquiryService(InquiryRepository inquiryRepository) {
		this.inquiryRepository = inquiryRepository;
	}

	@Transactional
	public InquiryDetail create(User user, CreateInquiryRequest req) {
		String title = req == null || req.title() == null ? "" : req.title().trim();
		String body = req == null || req.body() == null ? "" : req.body().trim();
		if (title.isEmpty() || body.isEmpty()) {
			throw ApiException.badRequest("제목과 내용을 입력하세요");
		}
		if (title.length() > 200) {
			title = title.substring(0, 200);
		}
		Inquiry q = new Inquiry();
		q.setUser(user);
		q.setCustomerName(user.getNickname());
		q.setCustomerUid(user.getUsername());
		q.setPhone(user.getPhone());
		q.setTitle(title);
		q.setBody(body);
		q.setStatus(Status.IN_PROGRESS);
		LocalDateTime now = LocalDateTime.now();
		q.setCreatedAt(now);
		q.setUpdatedAt(now);
		inquiryRepository.save(q);
		return toDetail(q, user.getId(), false);
	}

	@Transactional(readOnly = true)
	public PageResult<InquirySummary> listAdmin(int page, int size) {
		int s = Math.min(Math.max(1, size), 50);
		int p = Math.max(1, page);
		Page<Inquiry> result = inquiryRepository.findAllBy(PageRequest.of(p - 1, s, Sort.by(Sort.Order.desc("id"))));
		return PageResult.of(result.getContent().stream().map(i -> toSummary(i, null)).toList(), p, s,
				result.getTotalElements());
	}

	@Transactional(readOnly = true)
	public PageResult<InquirySummary> listMine(User user, int page, int size) {
		int s = Math.min(Math.max(1, size), 50);
		int p = Math.max(1, page);
		Page<Inquiry> result = inquiryRepository.findByUserId(user.getId(),
				PageRequest.of(p - 1, s, Sort.by(Sort.Order.desc("id"))));
		return PageResult.of(result.getContent().stream().map(i -> toSummary(i, user.getId())).toList(), p, s,
				result.getTotalElements());
	}

	@Transactional(readOnly = true)
	public InquiryDetail detail(Long id, User user, boolean admin) {
		Inquiry q = inquiryRepository.findWithRepliesById(id)
				.orElseThrow(() -> ApiException.notFound("문의를 찾지 못했어요"));
		Long viewerId = user == null ? null : user.getId();
		if (!admin && !isOwner(q, viewerId)) {
			throw ApiException.forbidden("본인 문의만 확인할 수 있어요");
		}
		return toDetail(q, viewerId, admin);
	}

	@Transactional
	public InquiryDetail reply(Long id, User user, boolean admin, String rawBody) {
		Inquiry q = inquiryRepository.findWithRepliesById(id)
				.orElseThrow(() -> ApiException.notFound("문의를 찾지 못했어요"));
		Long viewerId = user == null ? null : user.getId();
		if (!admin && !isOwner(q, viewerId)) {
			throw ApiException.forbidden("본인 문의에만 답글을 달 수 있어요");
		}
		if (q.getStatus() == Status.RESOLVED) {
			throw ApiException.badRequest("해결된 문의에는 답글을 달 수 없어요");
		}
		String body = rawBody == null ? "" : rawBody.trim();
		if (body.isEmpty()) {
			throw ApiException.badRequest("답글을 입력하세요");
		}
		if (body.length() > 2000) {
			body = body.substring(0, 2000);
		}
		InquiryReply reply = new InquiryReply();
		reply.setAuthorName(admin ? "관리자" : user.getNickname());
		reply.setAuthorRole(admin ? InquiryReply.AuthorRole.ADMIN : InquiryReply.AuthorRole.USER);
		reply.setBody(body);
		reply.setCreatedAt(LocalDateTime.now());
		q.addReply(reply);
		q.setUpdatedAt(LocalDateTime.now());
		inquiryRepository.save(q);
		return toDetail(q, viewerId, admin);
	}

	/** 해결됨 is a customer-only action. */
	@Transactional
	public InquiryDetail resolve(Long id, User user, boolean admin) {
		if (admin) {
			throw ApiException.forbidden("해결됨 처리는 고객만 할 수 있어요");
		}
		Inquiry q = inquiryRepository.findWithRepliesById(id)
				.orElseThrow(() -> ApiException.notFound("문의를 찾지 못했어요"));
		if (!isOwner(q, user.getId())) {
			throw ApiException.forbidden("본인 문의만 해결됨 처리할 수 있어요");
		}
		q.setStatus(Status.RESOLVED);
		q.setUpdatedAt(LocalDateTime.now());
		inquiryRepository.save(q);
		return toDetail(q, user.getId(), false);
	}

	private static boolean isOwner(Inquiry q, Long userId) {
		return userId != null && q.getUser() != null && userId.equals(q.getUser().getId());
	}

	private InquirySummary toSummary(Inquiry q, Long viewerId) {
		return new InquirySummary(q.getId(), q.getTitle(), q.getCustomerName(), uidOf(q),
				q.getCreatedAt().format(DATETIME), q.getStatus().getLabel());
	}

	private static String uidOf(Inquiry q) {
		if (q.getCustomerUid() != null && !q.getCustomerUid().isBlank()) {
			return q.getCustomerUid();
		}
		return q.getUser() == null ? "-" : q.getUser().getUsername();
	}

	private InquiryDetail toDetail(Inquiry q, Long viewerId, boolean admin) {
		List<ReplyDto> replies = q.getReplies().stream()
				.sorted(Comparator.comparing(InquiryReply::getCreatedAt).thenComparing(InquiryReply::getId))
				.map(r -> new ReplyDto(r.getId(), r.getAuthorName(), r.getBody(), r.getCreatedAt().format(DATETIME),
						r.getAuthorRole() == InquiryReply.AuthorRole.ADMIN))
				.toList();
		return new InquiryDetail(q.getId(), q.getTitle(), q.getCustomerName(), uidOf(q), q.getPhone(),
				q.getCreatedAt().format(DATETIME), q.getStatus().getLabel(), q.getBody(), replies,
				isOwner(q, viewerId), q.getStatus() == Status.RESOLVED);
	}
}
