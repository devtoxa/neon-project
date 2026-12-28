package com.neon.server.review;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReviewRepository extends JpaRepository<Review, Long> {

	@EntityGraph(attributePaths = { "user" })
	Page<Review> findByProductIdAndActiveTrue(Long productId, Pageable pageable);

	long countByProductIdAndActiveTrue(Long productId);

	List<Review> findByProductIdAndActiveTrue(Long productId);

	@EntityGraph(attributePaths = { "user" })
	@Query("""
			select r from Review r
			where r.user.id = :userId and r.active = true
			  and (:q = '' or lower(r.productName) like lower(concat('%', :q, '%')) or lower(r.body) like lower(concat('%', :q, '%')))
			""")
	Page<Review> searchMine(@Param("userId") Long userId, @Param("q") String q, Pageable pageable);

	@EntityGraph(attributePaths = { "user" })
	@Query("select r from Review r where r.id = :id")
	java.util.Optional<Review> findWithUser(@Param("id") Long id);
}
