package com.apotek.modules.masterdata.controller;
import com.apotek.modules.masterdata.model.*;
import com.apotek.modules.masterdata.repository.*;
import com.apotek.modules.masterdata.dto.*;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final SupplierRepository supplierRepository;
    private final BranchRepository branchRepository;
    private final com.apotek.modules.inventory.service.InventoryService inventoryService;

    @PostMapping("/bulk")
    @PreAuthorize("hasAnyRole('ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR')")
    @org.springframework.transaction.annotation.Transactional
    public ResponseEntity<List<Product>> bulkCreate(
            @RequestBody List<ProductImportDTO> dtos,
            @RequestParam(required = false) Long branchId) {
        
        List<Product> existingProducts = productRepository.findAll();
        java.util.Map<String, Product> existingBySku = new java.util.HashMap<>();
        java.util.Map<String, Product> existingByName = new java.util.HashMap<>();
        for (Product ep : existingProducts) {
            if (ep.getSku() != null && !ep.getSku().isBlank()) {
                existingBySku.put(ep.getSku().trim().toLowerCase(), ep);
            }
            if (ep.getName() != null && !ep.getName().isBlank()) {
                existingByName.put(ep.getName().trim().toLowerCase(), ep);
            }
        }

        List<Product> productsToSave = dtos.stream()
                .filter(dto -> dto.getName() != null && !dto.getName().isBlank())
                .map(dto -> {
            Product product = null;
            if (dto.getSku() != null && !dto.getSku().isBlank()) {
                product = existingBySku.get(dto.getSku().trim().toLowerCase());
            }
            if (product == null && dto.getName() != null && !dto.getName().isBlank()) {
                product = existingByName.get(dto.getName().trim().toLowerCase());
            }
            boolean isNew = (product == null);
            if (isNew) {
                product = new Product();
            }

            product.setName(dto.getName().trim());
            if (dto.getSku() != null && !dto.getSku().isBlank()) {
                product.setSku(dto.getSku().trim());
            }
            if (dto.getBarcode() != null && !dto.getBarcode().isBlank()) {
                product.setBarcode(dto.getBarcode().trim());
            }
            if (dto.getDescription() != null) {
                product.setDescription(dto.getDescription());
            }
            product.setActive(true);
            if (dto.getPurchasePrice() != null && (isNew || dto.getPurchasePrice().compareTo(java.math.BigDecimal.ZERO) > 0)) {
                product.setPurchasePrice(dto.getPurchasePrice());
            } else if (isNew) {
                product.setPurchasePrice(java.math.BigDecimal.ZERO);
            }

            if (dto.getCategoryName() != null && !dto.getCategoryName().isBlank()) {
                Category category = categoryRepository.findByName(dto.getCategoryName().trim())
                        .orElseGet(() -> {
                            Category newCat = new Category();
                            newCat.setName(dto.getCategoryName().trim());
                            return categoryRepository.save(newCat);
                        });
                product.setCategory(category);
            }

            if (dto.getSupplierName() != null && !dto.getSupplierName().isBlank()) {
                Supplier supplier = supplierRepository.findByName(dto.getSupplierName().trim())
                        .orElseGet(() -> {
                            Supplier newSup = new Supplier();
                            newSup.setName(dto.getSupplierName().trim());
                            return supplierRepository.save(newSup);
                        });
                product.setSupplier(supplier);
            }

            if (dto.getUnits() != null && !dto.getUnits().isEmpty() && isNew) {
                for (ProductImportDTO.UnitDTO unitDto : dto.getUnits()) {
                    ProductUnit unit = new ProductUnit();
                    unit.setUnitName(unitDto.getUnitName());
                    unit.setPricePerUnit(unitDto.getPricePerUnit());
                    unit.setConversionToBase(unitDto.getConversionToBase());
                    unit.setBaseUnit(unitDto.isBaseUnit());
                    
                    if (unitDto.getAdditionalPrices() != null) {
                        for (ProductImportDTO.PriceDTO apDto : unitDto.getAdditionalPrices()) {
                            ProductUnitPrice ap = new ProductUnitPrice();
                            ap.setPriceLabel(apDto.getPriceLabel());
                            ap.setPrice(apDto.getPrice());
                            ap.setProductUnit(unit);
                            unit.getAdditionalPrices().add(ap);
                        }
                    }
                    product.addUnit(unit);
                }
            }

            if (product.getSku() != null && !product.getSku().isBlank()) {
                existingBySku.put(product.getSku().trim().toLowerCase(), product);
            }
            existingByName.put(product.getName().trim().toLowerCase(), product);

            return product;
        }).toList();

        List<Product> savedProducts = productRepository.saveAll(productsToSave);

        // Record initial stock if provided
        if (branchId != null) {
            String importRef = "IMPORT-DATA-" + java.time.LocalDate.now().toString();
            List<ProductImportDTO> validDtos = dtos.stream()
                    .filter(dto -> dto.getName() != null && !dto.getName().isBlank())
                    .toList();
            for (int i = 0; i < validDtos.size(); i++) {
                ProductImportDTO dto = validDtos.get(i);
                if (dto.getInitialStock() != null && dto.getInitialStock().compareTo(java.math.BigDecimal.ZERO) > 0) {
                    Product savedProduct = savedProducts.get(i);
                    String batchNo = (dto.getBatchNumber() != null && !dto.getBatchNumber().isBlank())
                            ? dto.getBatchNumber().trim()
                            : "INITIAL";
                    inventoryService.recordMovement(
                            branchId,
                            savedProduct.getId(),
                            "ADJUSTMENT",
                            dto.getInitialStock(),
                            batchNo,
                            dto.getExpiryDate(),
                            importRef,
                            "Saldo awal dari import produk: " + savedProduct.getName() + (dto.getSupplierName() != null ? " (Supplier: " + dto.getSupplierName() + ")" : ""),
                            savedProduct.getPurchasePrice() != null ? savedProduct.getPurchasePrice() : java.math.BigDecimal.ZERO,
                            savedProduct.getSupplier()
                    );
                }
            }
        }

        return ResponseEntity.ok(savedProducts);
    }

    @GetMapping
    public List<Product> getAll() {
        return productRepository.findAll();
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR')")
    public Product create(@RequestBody Product product) {
        if (product.getCategoryId() != null) {
            categoryRepository.findById(product.getCategoryId()).ifPresent(product::setCategory);
        }
        
        if (product.getBranchId() != null) {
            branchRepository.findById(product.getBranchId()).ifPresent(product::setBranch);
        }
        
        if (product.getUnits() != null) {
            product.getUnits().forEach(unit -> {
                unit.setProduct(product);
                if (unit.getAdditionalPrices() != null) {
                    unit.getAdditionalPrices().forEach(price -> price.setProductUnit(unit));
                }
            });
        }
        Product savedProduct = productRepository.save(product);

        // Record initial stock if provided
        if (product.getStockBranchId() != null && product.getInitialStock() != null && product.getInitialStock().compareTo(java.math.BigDecimal.ZERO) > 0) {
            String refNo = "INIT-STOCK-" + savedProduct.getId();
            inventoryService.recordMovement(
                    product.getStockBranchId(),
                    savedProduct.getId(),
                    "ADJUSTMENT",
                    product.getInitialStock(),
                    "INITIAL",
                    null, // No expiry date by default
                    refNo,
                    "Saldo awal saat tambah produk baru: " + savedProduct.getName(),
                    product.getInitialPurchasePrice() != null 
                            ? product.getInitialPurchasePrice() 
                            : (product.getPurchasePrice() != null ? product.getPurchasePrice() : java.math.BigDecimal.ZERO)
            );
        }

        return savedProduct;
    }

    @GetMapping("/{id}")
    public ResponseEntity<Product> getById(@PathVariable Long id) {
        return productRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR')")
    public ResponseEntity<Product> update(@PathVariable Long id, @RequestBody Product details) {
        return productRepository.findById(id)
                .map(product -> {
                    product.setName(details.getName());
                    product.setSku(details.getSku());
                    product.setBarcode(details.getBarcode());
                    product.setDescription(details.getDescription());
                    product.setActiveSubstance(details.getActiveSubstance());
                    product.setActive(details.isActive());
                    product.setPurchasePrice(details.getPurchasePrice() != null ? details.getPurchasePrice() : java.math.BigDecimal.ZERO);
                    
                    if (details.getCategoryId() != null) {
                        categoryRepository.findById(details.getCategoryId()).ifPresent(product::setCategory);
                    } else {
                        product.setCategory(null);
                    }
                    
                    if (details.getBranchId() != null) {
                        branchRepository.findById(details.getBranchId()).ifPresent(product::setBranch);
                    } else {
                        product.setBranch(null);
                    }
                    
                    // Update units in-place to prevent ID regeneration
                    if (details.getUnits() != null) {
                        // Remove units that are no longer present
                        java.util.Set<Long> detailsUnitIds = details.getUnits().stream()
                                .map(ProductUnit::getId)
                                .filter(java.util.Objects::nonNull)
                                .collect(java.util.stream.Collectors.toSet());
                        
                        product.getUnits().removeIf(u -> u.getId() != null && !detailsUnitIds.contains(u.getId()));
                        
                        // Update existing units & add new ones
                        details.getUnits().forEach(unit -> {
                            if (unit.getId() != null) {
                                product.getUnits().stream()
                                        .filter(u -> u.getId().equals(unit.getId()))
                                        .findFirst()
                                        .ifPresent(existing -> {
                                            existing.setUnitName(unit.getUnitName());
                                            existing.setConversionToBase(unit.getConversionToBase());
                                            existing.setBaseUnit(unit.isBaseUnit());
                                            existing.setPricePerUnit(unit.getPricePerUnit());
                                            
                                            // Update additional prices in-place
                                            existing.getAdditionalPrices().clear();
                                            if (unit.getAdditionalPrices() != null) {
                                                unit.getAdditionalPrices().forEach(price -> {
                                                    price.setProductUnit(existing);
                                                    existing.getAdditionalPrices().add(price);
                                                });
                                            }
                                        });
                            } else {
                                // New unit
                                unit.setProduct(product);
                                if (unit.getAdditionalPrices() != null) {
                                    unit.getAdditionalPrices().forEach(price -> price.setProductUnit(unit));
                                }
                                product.getUnits().add(unit);
                            }
                        });
                    }
                    
                    return ResponseEntity.ok(productRepository.save(product));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR')")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        return productRepository.findById(id)
                .map(product -> {
                    try {
                        productRepository.delete(product);
                        return ResponseEntity.ok().build();
                    } catch (org.springframework.dao.DataIntegrityViolationException e) {
                        return ResponseEntity.badRequest().body(java.util.Map.of("message",
                                "Produk ini tidak dapat dihapus secara permanen karena memiliki riwayat transaksi/stok (penjualan, pembelian, atau penyesuaian)! " +
                                "Silakan ubah status produk menjadi 'Non-aktif' (Edit -> hilangkan centang 'Produk Aktif') sebagai gantinya."));
                    }
                })
                .orElse(ResponseEntity.notFound().build());
    }
}
