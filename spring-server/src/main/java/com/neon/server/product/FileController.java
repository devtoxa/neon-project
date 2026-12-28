package com.neon.server.product;

import java.nio.file.Path;

import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.neon.server.common.ApiException;
import com.neon.server.common.FileStorageService;
import com.neon.server.product.ProductDtos.UploadResponse;

/** Admin image upload + public serving. Files live under ./uploads and are served at /api/v1/files/{name}. */
@RestController
@RequestMapping("/api/v1")
public class FileController {

	private final FileStorageService storage;

	public FileController(FileStorageService storage) {
		this.storage = storage;
	}

	@PostMapping("/admin/files")
	@PreAuthorize("hasAnyRole('OWNER','STAFF')")
	public UploadResponse upload(@RequestParam("file") MultipartFile file) {
		return new UploadResponse(storage.storeImage(file));
	}

	@GetMapping("/files/{name}")
	public ResponseEntity<Resource> serve(@PathVariable String name) {
		Path path = storage.resolveFile(name).orElseThrow(() -> ApiException.notFound("파일을 찾지 못했어요"));
		return ResponseEntity.ok()
				.contentType(storage.mediaType(name))
				.cacheControl(CacheControl.noCache())
				.body(new FileSystemResource(path));
	}

	/** Member profile photos live in their own folder (uploads/profiles) and are addressed by file ID. */
	@GetMapping("/files/profile/{fileId}")
	public ResponseEntity<Resource> serveProfile(@PathVariable String fileId) {
		FileStorageService.StoredFile file = storage.findProfileImage(fileId)
				.orElseThrow(() -> ApiException.notFound("파일을 찾지 못했어요"));
		return ResponseEntity.ok()
				.contentType(storage.mediaTypeForExt(file.ext()))
				.cacheControl(CacheControl.noCache())
				.body(new FileSystemResource(file.path()));
	}
}
