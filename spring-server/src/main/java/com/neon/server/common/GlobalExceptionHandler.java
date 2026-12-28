package com.neon.server.common;

import java.util.LinkedHashMap;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestCookieException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

@RestControllerAdvice
public class GlobalExceptionHandler {

	private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

	private ResponseEntity<Map<String, Object>> body(HttpStatus status, String code, String message) {
		Map<String, Object> m = new LinkedHashMap<>();
		m.put("code", code);
		m.put("message", message);
		return ResponseEntity.status(status).body(m);
	}

	@ExceptionHandler(ApiException.class)
	public ResponseEntity<Map<String, Object>> handleApi(ApiException e) {
		return body(e.getStatus(), e.getCode(), e.getMessage());
	}

	@ExceptionHandler(MethodArgumentNotValidException.class)
	public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException e) {
		String msg = e.getBindingResult().getFieldErrors().stream()
				.findFirst()
				.map(fe -> fe.getDefaultMessage() == null ? "입력값을 확인하세요" : fe.getDefaultMessage())
				.orElse("입력값을 확인하세요");
		return body(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", msg);
	}

	@ExceptionHandler({ HttpMessageNotReadableException.class, MissingServletRequestParameterException.class,
			MethodArgumentTypeMismatchException.class, MissingServletRequestPartException.class })
	public ResponseEntity<Map<String, Object>> handleBadInput(Exception e) {
		return body(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "요청 형식이 올바르지 않아요");
	}

	@ExceptionHandler({ MissingRequestCookieException.class, AuthenticationException.class })
	public ResponseEntity<Map<String, Object>> handleUnauthorized(Exception e) {
		return body(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "로그인이 필요합니다");
	}

	@ExceptionHandler(AccessDeniedException.class)
	public ResponseEntity<Map<String, Object>> handleDenied(AccessDeniedException e) {
		return body(HttpStatus.FORBIDDEN, "FORBIDDEN", "접근 권한이 없습니다");
	}

	@ExceptionHandler(DataIntegrityViolationException.class)
	public ResponseEntity<Map<String, Object>> handleIntegrity(DataIntegrityViolationException e) {
		log.warn("Data integrity violation: {}", e.getMostSpecificCause().getMessage());
		return body(HttpStatus.CONFLICT, "CONFLICT", "이미 사용 중이거나 충돌하는 데이터예요");
	}

	@ExceptionHandler(MaxUploadSizeExceededException.class)
	public ResponseEntity<Map<String, Object>> handleUploadSize(MaxUploadSizeExceededException e) {
		return body(HttpStatus.PAYLOAD_TOO_LARGE, "FILE_TOO_LARGE", "파일 크기가 너무 커요");
	}

	@ExceptionHandler(HttpRequestMethodNotSupportedException.class)
	public ResponseEntity<Map<String, Object>> handleMethod(HttpRequestMethodNotSupportedException e) {
		return body(HttpStatus.METHOD_NOT_ALLOWED, "METHOD_NOT_ALLOWED", "지원하지 않는 요청 방식입니다");
	}

	@ExceptionHandler(Exception.class)
	public ResponseEntity<Map<String, Object>> handleUnknown(Exception e) {
		log.error("Unhandled exception", e);
		return body(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "서버 오류가 발생했어요. 잠시 후 다시 시도해 주세요");
	}
}
