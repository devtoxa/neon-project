package com.neon.server.product;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface ProductRepository extends JpaRepository<Product, Long>, JpaSpecificationExecutor<Product> {

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select p from Product p where p.id = :id")
	Optional<Product> findByIdForUpdate(@Param("id") Long id);

	List<Product> findByDeletedFalseOrderByIdAsc();

	Optional<Product> findByIdAndDeletedFalse(Long id);

	List<Product> findByDeletedFalseAndPublicYnTrueAndStatusOrderByIdAsc(Product.Status status);

	List<Product> findByDeletedFalseAndPublicYnTrueAndStatusOrderBySalesCountDescIdAsc(Product.Status status);

	long countByDeletedFalseAndPublicYnTrue();

	long countByDeletedFalse();
}
