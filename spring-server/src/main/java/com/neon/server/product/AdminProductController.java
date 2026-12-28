package com.neon.server.product;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.neon.server.common.PageResult;
import com.neon.server.product.ProductDtos.AdminProductDetail;
import com.neon.server.product.ProductDtos.AdminProductDto;
import com.neon.server.product.ProductDtos.InventoryResponse;
import com.neon.server.product.ProductDtos.MovementDto;
import com.neon.server.product.ProductDtos.ProductListResponse;
import com.neon.server.product.ProductDtos.ProductRequest;
import com.neon.server.product.ProductDtos.StatusRequest;
import com.neon.server.product.ProductDtos.StockAdjustRequest;
import com.neon.server.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasAnyRole('OWNER','STAFF')")
public class AdminProductController {

	private final ProductService productService;
	private final CurrentUser currentUser;

	public AdminProductController(ProductService productService, CurrentUser currentUser) {
		this.productService = productService;
		this.currentUser = currentUser;
	}

	// ----------------------------------------------------------- products

	@GetMapping("/products")
	public ProductListResponse list(@RequestParam(required = false) String category,
			@RequestParam(required = false) String q, @RequestParam(defaultValue = "1") int page,
			@RequestParam(defaultValue = "5") int size) {
		return productService.listAdmin(category, q, page, size);
	}

	@PostMapping("/products")
	public AdminProductDto create(@RequestBody ProductRequest req) {
		return productService.create(req, currentUser.require().getUsername());
	}

	@GetMapping("/products/{id}")
	public AdminProductDetail detail(@PathVariable Long id) {
		return productService.getAdminDetail(id);
	}

	@PutMapping("/products/{id}")
	public AdminProductDto update(@PathVariable Long id, @RequestBody ProductRequest req) {
		return productService.update(id, req, currentUser.require().getUsername());
	}

	@PatchMapping("/products/{id}/status")
	public AdminProductDto changeStatus(@PathVariable Long id, @RequestBody StatusRequest req) {
		return productService.changeStatus(id, req == null ? null : req.status(), currentUser.require().getUsername());
	}

	@DeleteMapping("/products/{id}")
	public ResponseEntity<Void> delete(@PathVariable Long id) {
		productService.softDelete(id, currentUser.require().getUsername());
		return ResponseEntity.noContent().build();
	}

	// ---------------------------------------------------------- inventory

	@GetMapping("/inventory")
	public InventoryResponse inventory(@RequestParam(required = false) String category,
			@RequestParam(required = false) String q, @RequestParam(defaultValue = "1") int page,
			@RequestParam(defaultValue = "5") int size) {
		return productService.inventory(category, q, page, size);
	}

	@PostMapping("/inventory/{productId}/adjust")
	public AdminProductDto adjustStock(@PathVariable Long productId, @RequestBody StockAdjustRequest req) {
		return productService.adjustStock(productId, req, currentUser.require().getUsername());
	}

	@GetMapping("/stock-movements")
	public PageResult<MovementDto> movements(@RequestParam(required = false) String q,
			@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "5") int size) {
		return productService.listMovements(q, page, size);
	}
}
