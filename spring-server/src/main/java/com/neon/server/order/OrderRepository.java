package com.neon.server.order;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrderRepository extends JpaRepository<Order, Long> {

	@EntityGraph(attributePaths = { "items" })
	Optional<Order> findWithItemsByOrderNo(String orderNo);

	@EntityGraph(attributePaths = { "items" })
	Page<Order> findBySource(Order.Source source, Pageable pageable);

	@EntityGraph(attributePaths = { "items", "user" })
	List<Order> findByUserIdAndSourceOrderByOrderedAtDescIdDesc(Long userId, Order.Source source);

	@EntityGraph(attributePaths = { "items" })
	List<Order> findByStateAndDoneAtGreaterThanEqualAndDoneAtLessThanOrderByDoneAtAscIdAsc(Order.State state,
			LocalDateTime from, LocalDateTime to);

	@EntityGraph(attributePaths = { "items", "user" })
	List<Order> findBySourceAndOrderedAtGreaterThanEqualAndOrderedAtLessThanOrderByOrderedAtAscIdAsc(
			Order.Source source, LocalDateTime from, LocalDateTime to);

	Optional<Order> findTopByOrderNoStartingWithOrderByOrderNoDesc(String prefix);
}
