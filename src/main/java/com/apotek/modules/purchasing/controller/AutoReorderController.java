package com.apotek.modules.purchasing.controller;
import com.apotek.modules.purchasing.model.*;
import com.apotek.modules.purchasing.repository.*;
import com.apotek.modules.purchasing.service.*;

import com.apotek.core.security.TenantContext;
import com.apotek.modules.inventory.model.Inventory;
import com.apotek.modules.inventory.model.InventoryBatch;
import com.apotek.modules.inventory.repository.InventoryBatchRepository;
import com.apotek.modules.inventory.repository.InventoryRepository;
import com.apotek.modules.masterdata.model.*;
import com.apotek.modules.masterdata.repository.*;
import com.apotek.modules.masterdata.controller.*;
import com.apotek.modules.sales.model.SaleDetail;
import com.apotek.modules.sales.repository.SaleDetailRepository;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/purchasing/auto-reorder")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN', 'OWNER', 'STAFF')")
public class AutoReorderController {

    private final InventoryRepository inventoryRepository;
    private final InventoryBatchRepository inventoryBatchRepository;
    private final SaleDetailRepository saleDetailRepository;
    private final PurchaseRepository purchaseRepository;
    private final SupplierRepository supplierRepository;
    private final BranchRepository branchRepository;
    private final ProductRepository productRepository;
    private final PurchasingService purchasingService;

    @GetMapping("/recommendations")
    public ResponseEntity<List<SupplierGroupDto>> getRecommendations(
            @RequestParam(required = false) Long branchId) {
        String tenantId = TenantContext.getCurrentTenant();
        if (branchId != null && branchId <= 0) {
            branchId = null;
        }
        
        // 1. Fetch COMPLETED sales details in last 30 days using actual saleDate
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime start30DaysAgo = now.minusDays(30);
        List<SaleDetail> sales30Days = saleDetailRepository.findCompletedByTenantAndBranchAndSaleDateBetween(
                tenantId, branchId, start30DaysAgo, now
        );

        // Sum base-unit quantities sold per (branchId, productId) and track earliest sale date per branch
        Map<String, BigDecimal> branchProductSalesSum = new HashMap<>();
        Map<Long, LocalDate> earliestSaleDateByBranch = new HashMap<>();

        for (SaleDetail detail : sales30Days) {
            if (detail.getSale() == null || detail.getSale().getBranch() == null) continue;
            Long saleBranchId = detail.getSale().getBranch().getId();
            LocalDate saleDate = detail.getSale().getSaleDate() != null
                    ? detail.getSale().getSaleDate().toLocalDate()
                    : LocalDate.now();
            earliestSaleDateByBranch.merge(saleBranchId, saleDate, (d1, d2) -> d1.isBefore(d2) ? d1 : d2);

            if (detail.getProduct() != null) {
                Long productId = detail.getProduct().getId();
                BigDecimal qty = detail.getQuantity() != null ? detail.getQuantity() : BigDecimal.ZERO;
                BigDecimal conv = BigDecimal.valueOf(
                        detail.getConversionFactor() != null && detail.getConversionFactor() > 0
                                ? detail.getConversionFactor()
                                : 1
                );
                BigDecimal baseQty = qty.multiply(conv);
                String key = saleBranchId + "_" + productId;
                branchProductSalesSum.put(key, branchProductSalesSum.getOrDefault(key, BigDecimal.ZERO).add(baseQty));
            } else if (Boolean.TRUE.equals(detail.getIsCompound()) && detail.getIngredients() != null) {
                for (com.apotek.modules.sales.model.SaleDetailIngredient ing : detail.getIngredients()) {
                    if (ing.getProduct() != null) {
                        Long productId = ing.getProduct().getId();
                        BigDecimal qty = ing.getQuantity() != null ? ing.getQuantity() : BigDecimal.ZERO;
                        String key = saleBranchId + "_" + productId;
                        branchProductSalesSum.put(key, branchProductSalesSum.getOrDefault(key, BigDecimal.ZERO).add(qty));
                    }
                }
            }
        }

        // Preload batches once for fast lookup of latest purchase price and fallback supplier/PBF
        List<InventoryBatch> allBatches = inventoryBatchRepository.findAll();
        Map<Long, InventoryBatch> latestBatchByProduct = new HashMap<>();
        for (InventoryBatch b : allBatches) {
            if (b.getProduct() == null) continue;
            Long pid = b.getProduct().getId();
            InventoryBatch current = latestBatchByProduct.get(pid);
            if (current == null || (b.getId() != null && current.getId() != null && b.getId() > current.getId())) {
                latestBatchByProduct.put(pid, b);
            }
        }

        // 2. Fetch inventory items (optionally filtered by branchId)
        List<Inventory> inventories = (branchId != null)
                ? inventoryRepository.findByBranchId(branchId)
                : inventoryRepository.findAll();
        
        // Map to hold recommendations grouped by Supplier
        Map<Supplier, List<ReorderItemDto>> groupedRecommendations = new HashMap<>();
        List<ReorderItemDto> unmappedSupplierItems = new ArrayList<>();
        LocalDate today = LocalDate.now();

        for (Inventory item : inventories) {
            Product product = item.getProduct();
            if (product == null || !product.isActive() || item.getBranch() == null) continue;

            Long itemBranchId = item.getBranch().getId();
            BigDecimal currentStock = item.getStockQuantity() != null ? item.getStockQuantity() : BigDecimal.ZERO;
            BigDecimal minimumStock = item.getMinimumStock() != null ? item.getMinimumStock() : new BigDecimal("10.0");

            // Calculate actual active period days for this branch (clamped 1..30 days)
            LocalDate earliestDate = earliestSaleDateByBranch.get(itemBranchId);
            long effectiveDays = 30L;
            if (earliestDate != null) {
                long span = java.time.temporal.ChronoUnit.DAYS.between(earliestDate, today) + 1;
                effectiveDays = Math.max(1L, Math.min(30L, span));
            }

            // Calculate sales velocity (avg daily sales in base units)
            String key = itemBranchId + "_" + product.getId();
            BigDecimal totalSalesPeriod = branchProductSalesSum.getOrDefault(key, BigDecimal.ZERO);
            BigDecimal avgDailySales = totalSalesPeriod.divide(BigDecimal.valueOf(effectiveDays), 2, RoundingMode.HALF_UP);

            // Reorder Point (ROP) = (avgDailySales * 3 days lead time) + minimumStock
            BigDecimal leadTimeDays = new BigDecimal("3");
            BigDecimal reorderPoint = avgDailySales.multiply(leadTimeDays).add(minimumStock);

            // If current stock is less than or equal to ROP, recommend reordering!
            if (currentStock.compareTo(reorderPoint) <= 0) {
                ReorderItemDto dto = new ReorderItemDto();
                dto.setProductId(product.getId());
                dto.setProductName(product.getName());
                dto.setSku(product.getSku());
                dto.setBranchId(itemBranchId);
                dto.setBranchName(item.getBranch().getName());
                dto.setCurrentStock(currentStock);
                dto.setMinimumStock(minimumStock);
                dto.setTotalSoldPeriod(totalSalesPeriod.setScale(2, RoundingMode.HALF_UP).stripTrailingZeros());
                dto.setPeriodDays((int) effectiveDays);
                dto.setAvgDailySales(avgDailySales);
                dto.setReorderPoint(reorderPoint);

                // Calculate Suggested Quantity: enough for 30 days + minimumStock - currentStock
                BigDecimal targetQty = avgDailySales.multiply(new BigDecimal("30")).add(minimumStock);
                BigDecimal suggestedQty = targetQty.subtract(currentStock);
                
                // If suggested quantity is negative or less than minimum stock, default to minimumStock * 2
                if (suggestedQty.compareTo(BigDecimal.ZERO) <= 0 || avgDailySales.compareTo(BigDecimal.ZERO) == 0) {
                    suggestedQty = minimumStock.multiply(new BigDecimal("2"));
                }
                // Round up suggested quantity to whole number
                dto.setSuggestedQuantity(suggestedQty.setScale(0, RoundingMode.CEILING));

                // Fetch latest purchase price from latest batch or product master
                InventoryBatch latestBatch = latestBatchByProduct.get(product.getId());
                BigDecimal lastPurchasePrice = resolveLatestPurchasePrice(product, latestBatch);
                dto.setLastPurchasePrice(lastPurchasePrice);
                dto.setSellingPrice(product.getSellingPrice() != null ? product.getSellingPrice() : BigDecimal.ZERO);

                // Auto-link to PBF/Supplier: prioritize product.supplier, fallback to latest purchased batch's supplier
                Supplier supplier = product.getSupplier();
                if (supplier == null && latestBatch != null && latestBatch.getSupplier() != null) {
                    supplier = latestBatch.getSupplier();
                }

                if (supplier != null) {
                    dto.setSupplierId(supplier.getId());
                    dto.setSupplierName(supplier.getName());
                    groupedRecommendations.computeIfAbsent(supplier, k -> new ArrayList<>()).add(dto);
                } else {
                    dto.setSupplierId(0L);
                    dto.setSupplierName("Belum Ada Supplier");
                    unmappedSupplierItems.add(dto);
                }
            }
        }

        // Convert grouped map to DTO list
        List<SupplierGroupDto> result = new ArrayList<>();
        
        for (Map.Entry<Supplier, List<ReorderItemDto>> entry : groupedRecommendations.entrySet()) {
            Supplier supplier = entry.getKey();
            SupplierGroupDto groupDto = new SupplierGroupDto();
            groupDto.setSupplierId(supplier.getId());
            groupDto.setSupplierName(supplier.getName());
            groupDto.setSupplierPhone(supplier.getPhone());
            groupDto.setItems(entry.getValue());
            result.add(groupDto);
        }

        // Add group for items without supplier so user can see them
        if (!unmappedSupplierItems.isEmpty()) {
            SupplierGroupDto unmappedGroup = new SupplierGroupDto();
            unmappedGroup.setSupplierId(0L);
            unmappedGroup.setSupplierName("Belum Ada Supplier");
            unmappedGroup.setSupplierPhone("");
            unmappedGroup.setItems(unmappedSupplierItems);
            result.add(unmappedGroup);
        }

        // Sort by supplier name
        result.sort(Comparator.comparing(SupplierGroupDto::getSupplierName));

        return ResponseEntity.ok(result);
    }

    @PostMapping("/generate-pos")
    @Transactional
    public ResponseEntity<Map<String, Object>> generateDraftPOs(@RequestBody List<SupplierGroupDto> recommendations) {
        String tenantId = TenantContext.getCurrentTenant();
        int poCount = 0;
        List<Long> generatedPoIds = new ArrayList<>();

        for (SupplierGroupDto group : recommendations) {
            // Skip "Belum Ada Supplier" or empty items
            if (group.getSupplierId() == null || group.getSupplierId() <= 0 || group.getItems() == null || group.getItems().isEmpty()) {
                continue;
            }

            // Group items by Branch so we create separate POs per branch
            Map<Long, List<ReorderItemDto>> itemsByBranch = group.getItems().stream()
                    .collect(Collectors.groupingBy(ReorderItemDto::getBranchId));

            for (Map.Entry<Long, List<ReorderItemDto>> branchEntry : itemsByBranch.entrySet()) {
                Long branchId = branchEntry.getKey();
                List<ReorderItemDto> branchItems = branchEntry.getValue();

                Purchase purchase = new Purchase();
                
                // Set Supplier
                Supplier supplier = supplierRepository.findById(group.getSupplierId()).orElse(null);
                if (supplier == null) continue;
                purchase.setSupplier(supplier);

                // Set Branch
                Branch branch = branchRepository.findById(branchId).orElse(null);
                if (branch == null) continue;
                purchase.setBranch(branch);

                purchase.setPurchaseDate(LocalDate.now());
                purchase.setInvoiceNumber("AUTO-PO-" + System.currentTimeMillis() / 1000 + "-" + branchId);
                purchase.setStatus("DRAFT");
                purchase.setPaymentMethod("CASH");
                purchase.setTenantId(tenantId);
                purchase.setNotes("Generated otomatis oleh Auto-Reorder System.");

                BigDecimal totalAmount = BigDecimal.ZERO;

                for (ReorderItemDto item : branchItems) {
                    PurchaseDetail detail = new PurchaseDetail();
                    
                    Product product = productRepository.findById(item.getProductId()).orElse(null);
                    if (product == null) continue;
                    
                    detail.setProduct(product);
                    detail.setQuantity(item.getSuggestedQuantity());
                    detail.setUnitPrice(item.getLastPurchasePrice());
                    
                    BigDecimal subtotal = item.getSuggestedQuantity().multiply(item.getLastPurchasePrice());
                    detail.setSubtotal(subtotal);
                    
                    totalAmount = totalAmount.add(subtotal);
                    purchase.addDetail(detail);
                }

                purchase.setTotalAmount(totalAmount);
                Purchase saved = purchasingService.createPurchase(purchase);
                generatedPoIds.add(saved.getId());
                poCount++;
            }
        }

        Map<String, Object> response = new HashMap<>();
        response.put("success", true);
        response.put("message", "Berhasil membuat " + poCount + " draf Surat Pesanan (PO).");
        response.put("generatedPoIds", generatedPoIds);

        return ResponseEntity.ok(response);
    }

    @PatchMapping("/link-supplier")
    @Transactional
    public ResponseEntity<Map<String, Object>> linkProductSupplier(@RequestBody Map<String, Long> payload) {
        Long productId = payload.get("productId");
        Long supplierId = payload.get("supplierId");
        if (productId == null || supplierId == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "productId dan supplierId wajib diisi"));
        }
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new IllegalArgumentException("Produk tidak ditemukan"));
        Supplier supplier = supplierRepository.findById(supplierId)
                .orElseThrow(() -> new IllegalArgumentException("Supplier/PBF tidak ditemukan"));

        product.setSupplier(supplier);
        productRepository.save(product);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "productId", product.getId(),
                "supplierId", supplier.getId(),
                "supplierName", supplier.getName()
        ));
    }

    private BigDecimal resolveLatestPurchasePrice(Product product, InventoryBatch latestBatch) {
        if (latestBatch != null && latestBatch.getPurchasePrice() != null && latestBatch.getPurchasePrice().compareTo(BigDecimal.ZERO) > 0) {
            return latestBatch.getPurchasePrice();
        }
        if (product.getPurchasePrice() != null && product.getPurchasePrice().compareTo(BigDecimal.ZERO) > 0) {
            return product.getPurchasePrice();
        }
        BigDecimal sellingPrice = product.getSellingPrice();
        if (sellingPrice != null && sellingPrice.compareTo(BigDecimal.ZERO) > 0) {
            return sellingPrice.multiply(new BigDecimal("0.8")).setScale(0, RoundingMode.HALF_UP);
        }
        return BigDecimal.ZERO;
    }

    @Data
    public static class SupplierGroupDto {
        private Long supplierId;
        private String supplierName;
        private String supplierPhone;
        private List<ReorderItemDto> items;
    }

    @Data
    public static class ReorderItemDto {
        private Long productId;
        private String productName;
        private String sku;
        private Long branchId;
        private String branchName;
        private Long supplierId;
        private String supplierName;
        private BigDecimal currentStock;
        private BigDecimal minimumStock;
        private BigDecimal totalSoldPeriod;
        private Integer periodDays;
        private BigDecimal avgDailySales;
        private BigDecimal reorderPoint;
        private BigDecimal suggestedQuantity;
        private BigDecimal lastPurchasePrice;
        private BigDecimal sellingPrice;
    }
}
