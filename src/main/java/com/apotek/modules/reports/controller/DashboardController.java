package com.apotek.modules.reports.controller;

import com.apotek.modules.inventory.model.InventoryBatch;
import com.apotek.modules.inventory.repository.InventoryBatchRepository;
import com.apotek.modules.inventory.repository.InventoryRepository;
import com.apotek.modules.masterdata.model.Supplier;
import com.apotek.modules.sales.repository.SaleRepository;
import com.apotek.modules.sales.repository.SalesReturnRepository;
import lombok.Builder;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final SaleRepository saleRepository;
    private final InventoryRepository inventoryRepository;
    private final InventoryBatchRepository inventoryBatchRepository;
    private final com.apotek.modules.inventory.repository.StockMovementRepository stockMovementRepository;
    private final SalesReturnRepository salesReturnRepository;

    @GetMapping("/recent-activities")
    public List<ActivityData> getRecentActivities(@RequestParam(required = false) Long branchId) {
        if (branchId != null && branchId <= 0) {
            branchId = null;
        }
        List<com.apotek.modules.inventory.model.StockMovement> movements;
        if (branchId != null) {
            movements = stockMovementRepository.findTop10ByBranchIdOrderByCreatedAtDesc(branchId);
        } else {
            movements = stockMovementRepository.findTop10ByOrderByCreatedAtDesc();
        }

        return movements.stream().map(m -> ActivityData.builder()
                .type(m.getType())
                .productName(m.getProduct().getName())
                .quantity(m.getQuantity())
                .branchName(m.getBranch().getName())
                .createdAt(m.getCreatedAt())
                .notes(m.getNotes())
                .build())
                .collect(Collectors.toList());
    }

    @Data
    @Builder
    public static class ActivityData {
        private String type;
        private String productName;
        private BigDecimal quantity;
        private String branchName;
        private LocalDateTime createdAt;
        private String notes;
    }

    @GetMapping("/stats")
    public DashboardStats getStats(@RequestParam(required = false) Long branchId) {
        if (branchId != null && branchId <= 0) {
            branchId = null;
        }
        LocalDateTime startOfDay = LocalDateTime.of(LocalDate.now(), LocalTime.MIN);
        LocalDateTime endOfDay = LocalDateTime.of(LocalDate.now(), LocalTime.MAX);

        BigDecimal totalSalesToday = saleRepository.sumSalesByBranchAndDateBetween(branchId, startOfDay, endOfDay);
        if (totalSalesToday == null) totalSalesToday = BigDecimal.ZERO;

        BigDecimal totalRefundsToday = salesReturnRepository.sumRefundsByBranchAndDateBetween(branchId, startOfDay, endOfDay);
        if (totalRefundsToday == null) totalRefundsToday = BigDecimal.ZERO;

        totalSalesToday = totalSalesToday.subtract(totalRefundsToday);

        long transactionsToday = saleRepository.countSalesByBranchAndDateBetween(branchId, startOfDay, endOfDay);

        LocalDate today = LocalDate.now();
        List<InventoryBatch> activeBatches = inventoryBatchRepository.findActiveBatchesWithStock(branchId);
        long expiredCount = 0;
        long nearExpiredCount = 0;
        for (InventoryBatch b : activeBatches) {
            if (b.getExpiryDate() == null) continue;
            if (b.getExpiryDate().isBefore(today)) {
                expiredCount++;
            } else {
                int pbfMonths = resolvePbfReturnMonths(b);
                if (!b.getExpiryDate().isAfter(today.plusMonths(pbfMonths))) {
                    nearExpiredCount++;
                }
            }
        }

        long lowStockCount = inventoryRepository.countLowStockItems(branchId);

        return DashboardStats.builder()
                .totalSalesToday(totalSalesToday)
                .transactionsToday(transactionsToday)
                .expiredProductsCount(expiredCount)
                .nearExpiredProductsCount(nearExpiredCount)
                .lowStockProductsCount(lowStockCount)
                .build();
    }

    @GetMapping("/alerts")
    public DashboardAlerts getAlerts(@RequestParam(required = false) Long branchId) {
        if (branchId != null && branchId <= 0) {
            branchId = null;
        }
        LocalDate today = LocalDate.now();
        List<InventoryBatch> activeBatches = inventoryBatchRepository.findActiveBatchesWithStock(branchId);
        List<InventoryBatch> expiringBatches = activeBatches.stream()
                .filter(b -> b.getExpiryDate() != null && !b.getExpiryDate().isAfter(today.plusMonths(resolvePbfReturnMonths(b))))
                .collect(Collectors.toList());

        List<com.apotek.modules.inventory.model.Inventory> lowStockItems = 
                inventoryRepository.findLowStockItems(branchId);

        return DashboardAlerts.builder()
                .expiringBatches(expiringBatches)
                .lowStockItems(lowStockItems)
                .build();
    }

    @GetMapping("/notifications")
    public NotificationResponse getNotifications(@RequestParam(required = false) Long branchId) {
        if (branchId != null && branchId <= 0) {
            branchId = null;
        }
        LocalDate today = LocalDate.now();
        List<InventoryBatch> activeBatches = inventoryBatchRepository.findActiveBatchesWithStock(branchId);

        List<ExpiryNotificationItem> expiryNotifications = new ArrayList<>();
        long expiredCount = 0;
        long nearExpPbfCount = 0;

        for (InventoryBatch b : activeBatches) {
            if (b.getExpiryDate() == null) continue;
            Supplier effectiveSupplier = resolveEffectiveSupplier(b);
            int pbfMonths = resolvePbfReturnMonths(b);
            LocalDate warningLimit = today.plusMonths(pbfMonths);

            boolean isExpired = b.getExpiryDate().isBefore(today);
            boolean isNearExpPbf = !isExpired && !b.getExpiryDate().isAfter(warningLimit);

            if (isExpired || isNearExpPbf) {
                if (isExpired) expiredCount++;
                else nearExpPbfCount++;

                long daysUntilExpiry = ChronoUnit.DAYS.between(today, b.getExpiryDate());
                LocalDate returnDeadlineDate = b.getExpiryDate().minusMonths(pbfMonths);
                expiryNotifications.add(ExpiryNotificationItem.builder()
                        .batchId(b.getId())
                        .productId(b.getProduct() != null ? b.getProduct().getId() : null)
                        .productName(b.getProduct() != null ? b.getProduct().getName() : "-")
                        .sku(b.getProduct() != null ? b.getProduct().getSku() : null)
                        .branchId(b.getBranch() != null ? b.getBranch().getId() : null)
                        .branchName(b.getBranch() != null ? b.getBranch().getName() : "-")
                        .batchNumber(b.getBatchNumber())
                        .expiryDate(b.getExpiryDate())
                        .currentQuantity(b.getCurrentQuantity())
                        .supplierId(effectiveSupplier != null ? effectiveSupplier.getId() : null)
                        .supplierName(effectiveSupplier != null ? effectiveSupplier.getName() : "Default Sistem")
                        .pbfReturnMonths(pbfMonths)
                        .daysUntilExpiry(daysUntilExpiry)
                        .returnDeadlineDate(returnDeadlineDate)
                        .status(isExpired ? "EXPIRED" : "NEAR_EXP_PBF")
                        .build());
            }
        }

        return NotificationResponse.builder()
                .totalCount(expiryNotifications.size())
                .expiredCount(expiredCount)
                .nearExpPbfCount(nearExpPbfCount)
                .expiryNotifications(expiryNotifications)
                .build();
    }

    private Supplier resolveEffectiveSupplier(InventoryBatch batch) {
        if (batch.getSupplier() != null) return batch.getSupplier();
        if (batch.getProduct() != null && batch.getProduct().getSupplier() != null) {
            return batch.getProduct().getSupplier();
        }
        return null;
    }

    private int resolvePbfReturnMonths(InventoryBatch batch) {
        Supplier s = resolveEffectiveSupplier(batch);
        if (s != null && s.getExpiryReturnMonths() != null && s.getExpiryReturnMonths() > 0) {
            return s.getExpiryReturnMonths();
        }
        return 3; // Default 3 bulan sebelum ED
    }

    @Data
    @Builder
    public static class NotificationResponse {
        private int totalCount;
        private long expiredCount;
        private long nearExpPbfCount;
        private List<ExpiryNotificationItem> expiryNotifications;
    }

    @Data
    @Builder
    public static class ExpiryNotificationItem {
        private Long batchId;
        private Long productId;
        private String productName;
        private String sku;
        private Long branchId;
        private String branchName;
        private String batchNumber;
        private LocalDate expiryDate;
        private BigDecimal currentQuantity;
        private Long supplierId;
        private String supplierName;
        private int pbfReturnMonths;
        private long daysUntilExpiry;
        private LocalDate returnDeadlineDate;
        private String status; // EXPIRED, NEAR_EXP_PBF
    }

    @Data
    @Builder
    public static class DashboardAlerts {
        private List<com.apotek.modules.inventory.model.InventoryBatch> expiringBatches;
        private List<com.apotek.modules.inventory.model.Inventory> lowStockItems;
    }

    public static class DashboardStats {
        private BigDecimal totalSalesToday;
        private long transactionsToday;
        private long expiredProductsCount;
        private long nearExpiredProductsCount;
        private long lowStockProductsCount;

        public BigDecimal getTotalSalesToday() { return totalSalesToday; }
        public void setTotalSalesToday(BigDecimal totalSalesToday) { this.totalSalesToday = totalSalesToday; }
        public long getTransactionsToday() { return transactionsToday; }
        public void setTransactionsToday(long transactionsToday) { this.transactionsToday = transactionsToday; }
        public long getExpiredProductsCount() { return expiredProductsCount; }
        public void setExpiredProductsCount(long expiredCount) { this.expiredProductsCount = expiredCount; }
        public long getNearExpiredProductsCount() { return nearExpiredProductsCount; }
        public void setNearExpiredProductsCount(long nearExpiredCount) { this.nearExpiredProductsCount = nearExpiredCount; }
        public long getLowStockProductsCount() { return lowStockProductsCount; }
        public void setLowStockProductsCount(long lowStockCount) { this.lowStockProductsCount = lowStockCount; }

        public static DashboardStatsBuilder builder() { return new DashboardStatsBuilder(); }

        public static class DashboardStatsBuilder {
            private BigDecimal totalSalesToday;
            private long transactionsToday;
            private long expiredCount;
            private long nearExpiredCount;
            private long lowStockCount;
            public DashboardStatsBuilder totalSalesToday(BigDecimal total) { this.totalSalesToday = total; return this; }
            public DashboardStatsBuilder transactionsToday(long count) { this.transactionsToday = count; return this; }
            public DashboardStatsBuilder expiredProductsCount(long count) { this.expiredCount = count; return this; }
            public DashboardStatsBuilder nearExpiredProductsCount(long count) { this.nearExpiredCount = count; return this; }
            public DashboardStatsBuilder lowStockProductsCount(long count) { this.lowStockCount = count; return this; }
            public DashboardStats build() {
                DashboardStats stats = new DashboardStats();
                stats.setTotalSalesToday(totalSalesToday);
                stats.setTransactionsToday(transactionsToday);
                stats.setExpiredProductsCount(expiredCount);
                stats.setNearExpiredProductsCount(nearExpiredCount);
                stats.setLowStockProductsCount(lowStockCount);
                return stats;
            }
        }
    }
}
