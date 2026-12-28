package com.neon.server.purchase;

import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PurchaseRepository extends JpaRepository<Purchase, Long> {

	@EntityGraph(attributePaths = { "items" })
	Optional<Purchase> findWithItemsByPurchaseNo(String purchaseNo);

	Optional<Purchase> findTopByPurchaseNoStartingWithOrderByPurchaseNoDesc(String prefix);

	@Query(value = """
			select p from Purchase p
			where :q = '' or p.purchaseNo like concat('%', :q, '%')
			   or exists (select 1 from PurchaseItem i where i.purchase = p and i.productName like concat('%', :q, '%'))
			""", countQuery = """
			select count(p) from Purchase p
			where :q = '' or p.purchaseNo like concat('%', :q, '%')
			   or exists (select 1 from PurchaseItem i where i.purchase = p and i.productName like concat('%', :q, '%'))
			""")
	Page<Purchase> search(@Param("q") String q, Pageable pageable);
}
