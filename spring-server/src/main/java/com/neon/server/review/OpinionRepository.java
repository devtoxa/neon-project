package com.neon.server.review;

import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OpinionRepository extends JpaRepository<Opinion, Long> {

	@EntityGraph(attributePaths = { "user" })
	Page<Opinion> findByProductIdAndActiveTrue(Long productId, Pageable pageable);

	long countByProductIdAndActiveTrue(Long productId);

	@EntityGraph(attributePaths = { "user" })
	Optional<Opinion> findWithUserById(Long id);
}
