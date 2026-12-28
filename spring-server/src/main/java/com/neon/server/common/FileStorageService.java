package com.neon.server.common;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * Local image storage under ./uploads:
 * - product images: ./uploads/{uuid}.{ext}         (public URL /api/v1/files/{name})
 * - profile photos: ./uploads/profiles/{fileId}.{ext} (public URL /api/v1/files/profile/{fileId})
 *
 * Profile photos are stored by file ID only (32-char UUID hex without dashes); the member row keeps
 * only that ID, and the public URL is derived from it when building the user DTO.
 */
@Service
public class FileStorageService {

	private static final Set<String> ALLOWED_EXT = Set.of("jpg", "jpeg", "png", "gif", "webp");
	private static final Pattern SAFE_NAME = Pattern.compile("^[a-zA-Z0-9_-]+\\.(jpg|jpeg|png|gif|webp)$");
	private static final Pattern PROFILE_ID = Pattern.compile("^[a-f0-9]{32}$");
	private static final String PUBLIC_PREFIX = "/api/v1/files/";
	private static final String PROFILE_PREFIX = "/api/v1/files/profile/";
	private static final long MAX_BYTES = 5L * 1024 * 1024;

	public record StoredFile(Path path, String ext) {
	}

	private final Path uploadDir;
	private final Path profileDir;

	public FileStorageService(@Value("${neon.upload-dir:./uploads}") String uploadDir) {
		this.uploadDir = Paths.get(uploadDir).toAbsolutePath().normalize();
		this.profileDir = this.uploadDir.resolve("profiles").normalize();
	}

	// ------------------------------------------------------- product images

	/** Validates and stores a product image in ./uploads, returning its public URL. */
	public String storeImage(MultipartFile file) {
		String ext = validatedExtension(file);
		String name = UUID.randomUUID().toString().replace("-", "") + "." + ext;
		try {
			Files.createDirectories(uploadDir);
			file.transferTo(uploadDir.resolve(name));
		} catch (IOException e) {
			throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "UPLOAD_FAILED", "이미지 저장에 실패했어요");
		}
		return PUBLIC_PREFIX + name;
	}

	public Optional<Path> resolveFile(String name) {
		if (name == null || !SAFE_NAME.matcher(name).matches()) {
			return Optional.empty();
		}
		Path path = uploadDir.resolve(name).normalize();
		if (path.getParent() == null || !path.getParent().equals(uploadDir) || !Files.isRegularFile(path)) {
			return Optional.empty();
		}
		return Optional.of(path);
	}

	/** Deletes a previously uploaded product image referenced by its public URL; ignores anything else. */
	public void deleteByUrl(String url) {
		if (url == null || !url.startsWith(PUBLIC_PREFIX) || url.startsWith(PROFILE_PREFIX)) {
			return;
		}
		String name = url.substring(PUBLIC_PREFIX.length());
		resolveFile(name).ifPresent(path -> {
			try {
				Files.deleteIfExists(path);
			} catch (IOException ignored) {
				// leftover files are harmless
			}
		});
	}

	// -------------------------------------------------------- profile photos

	/** Stores a member profile photo in ./uploads/profiles/{fileId}.{ext} and returns the new file ID. */
	public String storeProfileImage(Long userId, MultipartFile file) {
		String ext = validatedExtension(file);
		String fileId = UUID.randomUUID().toString().replace("-", "");
		try {
			Files.createDirectories(profileDir);
			file.transferTo(profileDir.resolve(fileId + "." + ext));
		} catch (IOException e) {
			throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "UPLOAD_FAILED", "이미지 저장에 실패했어요");
		}
		return fileId;
	}

	public Optional<StoredFile> findProfileImage(String fileId) {
		if (fileId == null || !PROFILE_ID.matcher(fileId).matches()) {
			return Optional.empty();
		}
		for (String ext : ALLOWED_EXT) {
			Path path = profileDir.resolve(fileId + "." + ext).normalize();
			if (path.startsWith(profileDir) && Files.isRegularFile(path)) {
				return Optional.of(new StoredFile(path, ext));
			}
		}
		return Optional.empty();
	}

	public void deleteProfileImage(String fileId) {
		if (fileId == null || !PROFILE_ID.matcher(fileId).matches()) {
			return;
		}
		for (String ext : ALLOWED_EXT) {
			try {
				Files.deleteIfExists(profileDir.resolve(fileId + "." + ext));
			} catch (IOException ignored) {
				// leftover files are harmless
			}
		}
	}

	public static String profileUrl(String fileId) {
		return fileId == null || fileId.isBlank() ? null : PROFILE_PREFIX + fileId;
	}

	// ---------------------------------------------------------------- types

	public MediaType mediaType(String filenameOrExt) {
		return mediaTypeForExt(filenameOrExt != null && filenameOrExt.contains(".")
				? extension(filenameOrExt)
				: (filenameOrExt == null ? "" : filenameOrExt.toLowerCase(Locale.ROOT)));
	}

	public MediaType mediaTypeForExt(String ext) {
		return switch (ext == null ? "" : ext.toLowerCase(Locale.ROOT)) {
			case "png" -> MediaType.IMAGE_PNG;
			case "gif" -> MediaType.IMAGE_GIF;
			case "webp" -> MediaType.parseMediaType("image/webp");
			default -> MediaType.IMAGE_JPEG;
		};
	}

	private String validatedExtension(MultipartFile file) {
		if (file == null || file.isEmpty()) {
			throw ApiException.badRequest("업로드할 이미지 파일을 선택하세요");
		}
		String contentType = file.getContentType();
		if (contentType == null || !contentType.toLowerCase(Locale.ROOT).startsWith("image/")) {
			throw ApiException.badRequest("이미지 파일만 업로드할 수 있어요");
		}
		if (file.getSize() > MAX_BYTES) {
			throw ApiException.badRequest("이미지는 5MB 이하만 업로드할 수 있어요");
		}
		String ext = extension(file.getOriginalFilename());
		if (!ALLOWED_EXT.contains(ext)) {
			throw ApiException.badRequest("jpg·png·gif·webp 이미지만 업로드할 수 있어요");
		}
		return ext;
	}

	private static String extension(String filename) {
		if (filename == null) {
			return "";
		}
		int dot = filename.lastIndexOf('.');
		return dot < 0 ? "" : filename.substring(dot + 1).toLowerCase(Locale.ROOT);
	}
}
