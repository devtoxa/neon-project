package com.neon.server.ai;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import com.neon.server.ai.AiDtos.ChatRequest;
import com.neon.server.ai.AiDtos.ChatResponse;
import com.neon.server.ai.AiDtos.RecommendRequest;
import com.neon.server.ai.AiDtos.RecommendResponse;
import com.neon.server.forecast.ForecastDtos.ForecastBatchRequest;
import com.neon.server.forecast.ForecastDtos.ForecastBatchResponse;

/** Internal HTTP client for python-ai (FastAPI :8001). Only this server calls the AI server. */
@Component
public class AiClient {

	private final RestClient restClient;

	public AiClient(RestClient.Builder builder, JdkClientHttpRequestFactory aiRequestFactory,
			@Value("${neon.ai.base-url}") String baseUrl, @Value("${neon.ai.internal-token}") String internalToken) {
		this.restClient = builder
				.baseUrl(baseUrl)
				.requestFactory(aiRequestFactory)
				.defaultHeader("X-Internal-Token", internalToken)
				.build();
	}

	public ForecastBatchResponse forecast(ForecastBatchRequest request) {
		return restClient.post().uri("/ai/forecast/batch").body(request).retrieve().body(ForecastBatchResponse.class);
	}

	public RecommendResponse recommend(RecommendRequest request) {
		return restClient.post().uri("/ai/recommend").body(request).retrieve().body(RecommendResponse.class);
	}

	public ChatResponse chat(ChatRequest request) {
		return restClient.post().uri("/ai/chat").body(request).retrieve().body(ChatResponse.class);
	}
}
