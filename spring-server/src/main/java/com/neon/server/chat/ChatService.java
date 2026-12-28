package com.neon.server.chat;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.neon.server.ai.AiClient;
import com.neon.server.ai.AiDtos.ChatRequest;
import com.neon.server.ai.AiDtos.ChatResponse;
import com.neon.server.ai.AiDtos.ChatSource;
import com.neon.server.common.ApiException;
import com.neon.server.forecast.ForecastDtos.ChatProduct;
import com.neon.server.product.Product;
import com.neon.server.product.ProductRepository;
import com.neon.server.user.User;

@Service
public class ChatService {

	private static final Logger log = LoggerFactory.getLogger(ChatService.class);

	private final ProductRepository productRepository;
	private final AiClient aiClient;

	public ChatService(ProductRepository productRepository, AiClient aiClient) {
		this.productRepository = productRepository;
		this.aiClient = aiClient;
	}

	@Transactional(readOnly = true)
	public ChatResponse chat(User user, String rawMessage) {
		String message = rawMessage == null ? "" : rawMessage.trim();
		if (message.isEmpty()) {
			throw ApiException.badRequest("질문을 입력하세요");
		}
		if (message.length() > 500) {
			message = message.substring(0, 500);
		}
		List<Product> publicProducts = productRepository
				.findByDeletedFalseAndPublicYnTrueAndStatusOrderByIdAsc(Product.Status.ON_SALE);
		List<ChatProduct> context = publicProducts.stream()
				.map(p -> new ChatProduct(p.getId(), p.getName(), p.getCategory(), p.getBrand(), p.getSpec(), p.getPrice(),
						p.getStock(), p.getRating(), true))
				.toList();
		try {
			ChatResponse res = aiClient.chat(new ChatRequest(message, user.getNickname(), context));
			if (res != null && res.answer() != null && !res.answer().isBlank()) {
				return res;
			}
		} catch (Exception e) {
			log.warn("python-ai chat failed ({}). Using deterministic fallback.", e.getMessage());
		}
		return fallback(message, publicProducts);
	}

	/** Deterministic fallback that never invents numbers: only reads real product stock/price from the DB. */
	private ChatResponse fallback(String message, List<Product> publicProducts) {
		if (message.contains("배송")) {
			return new ChatResponse("주문/배송 조회에서 배송 상태를 확인할 수 있어요.", List.of(), false, "fallback");
		}
		if (message.contains("반품") || message.contains("환불")) {
			return new ChatResponse("주문/배송 조회에서 환불 신청할 수 있어요. (데모 결제라 실제 돈은 움직이지 않아요)", List.of(), false,
					"fallback");
		}
		Product match = null;
		for (Product p : publicProducts) {
			String first = p.getName().split(" ")[0];
			if (!first.isEmpty() && message.contains(first)) {
				match = p;
				break;
			}
		}
		if (match == null) {
			for (Product p : publicProducts) {
				if (message.contains(p.getCategory())) {
					match = p;
					break;
				}
			}
		}
		if (match != null) {
			return new ChatResponse(match.getName() + " 재고 " + match.getStock() + "개, "
					+ String.format("%,d", match.getPrice()) + "원입니다.", List.of(), true, "fallback");
		}
		return new ChatResponse("MD 문서에서 찾지 못했어요. 문의로 남겨주세요.", List.of(), false, "fallback");
	}

}
