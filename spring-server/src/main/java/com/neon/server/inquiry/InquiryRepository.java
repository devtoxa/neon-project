package com.neon.server.inquiry;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InquiryRepository extends JpaRepository<Inquiry, Long> {

	@EntityGraph(attributePaths = { "replies" })
	Optional<Inquiry> findWithRepliesById(Long id);

	@EntityGraph(attributePaths = { "user" })
	List<Inquiry> findAllByOrderByIdDesc();

	@EntityGraph(attributePaths = { "user" })
	Page<Inquiry> findAllBy(Pageable pageable);

	@EntityGraph(attributePaths = { "user" })
	Page<Inquiry> findByUserId(Long userId, Pageable pageable);

	long countByStatusNot(Inquiry.Status status);
}
