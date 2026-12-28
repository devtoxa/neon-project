package com.neon.server.chat;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.neon.server.ai.AiDtos.ChatResponse;
import com.neon.server.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/chat")
public class ChatController {

	public record ChatMessageRequest(String message) {
	}

	private final ChatService chatService;
	private final CurrentUser currentUser;

	public ChatController(ChatService chatService, CurrentUser currentUser) {
		this.chatService = chatService;
		this.currentUser = currentUser;
	}

	/** Chatbot is available to logged-in customers only (not guests, not admins). */
	@PostMapping
	@PreAuthorize("hasRole('USER')")
	public ChatResponse chat(@RequestBody ChatMessageRequest req) {
		return chatService.chat(currentUser.require(), req == null ? null : req.message());
	}
}
