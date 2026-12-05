package com.apotek.modules.purchasing.service;
import com.apotek.modules.purchasing.dto.PurchaseImportDTO;
import com.apotek.modules.purchasing.model.*;
import com.apotek.modules.purchasing.repository.*;

import com.apotek.modules.inventory.service.InventoryService;
import com.apotek.modules.debt.service.DebtService;
import com.apotek.modules.masterdata.model.Branch;
import com.apotek.modules.masterdata.model.Product;
import com.apotek.modules.masterdata.model.Supplier;
import com.apotek.modules.masterdata.repository.BranchRepository;
import com.apotek.modules.masterdata.repository.ProductRepository;
import com.apotek.modules.masterdata.repository.SupplierRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class PurchasingService {

    private final PurchaseRepository purchaseRepository;
    private final InventoryService inventoryService;
    private final DebtService debtService;
    private final ProductRepository productRepository;
    private final SupplierRepository supplierRepository;
    private final BranchRepository branchRepository;

    public List<Purchase> getAll() {
        return purchaseRepository.findAll();
    }

    public List<Purchase> getByBranch(Long branchId) {
        return purchaseRepository.findByBranchIdOrderByPurchaseDateDesc(branchId);
    }

    public List<Purchase> getDrafts(Long branchId) {
        if (branchId != null) {
            return purchaseRepository.findByBranchIdAndStatusOrderByPurchaseDateDesc(branchId, "DRAFT");
        }
        return purchaseRepository.findByStatusOrderByPurchaseDateDesc("DRAFT");
    }

    public Purchase getById(Long id) {
        return purchaseRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new RuntimeException("Purchase not found with id: " + id));
    }

    @Transactional
    public Purchase createPurchase(Purchase purchase) {
        if (purchase.getSupplier() != null && purchase.getSupplier().getId() != null) {
            supplierRepository.findById(purchase.getSupplier().getId()).ifPresent(purchase::setSupplier);
        }
        if (purchase.getBranch() != null && purchase.getBranch().getId() != null) {
            branchRepository.findById(purchase.getBranch().getId()).ifPresent(purchase::setBranch);
        }

        calculateAndNormalizePricing(purchase);

        Purchase saved = purchaseRepository.save(purchase);

        if ("RECEIVED".equalsIgnoreCase(saved.getStatus())) {
            processStockUpdate(saved);
            debtService.createDebtFromPurchase(saved);
        }

        return saved;
    }

    @Transactional
    public Purchase receivePurchase(Long id, Purchase receiveData) {
        Purchase existing = purchaseRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new RuntimeException("Purchase not found with id: " + id));

        if (!"DRAFT".equalsIgnoreCase(existing.getStatus())) {
            throw new IllegalStateException("Hanya purchase order berstatus DRAFT yang dapat diterima");
        }

        // Update fields if provided
        if (receiveData.getInvoiceNumber() != null && !receiveData.getInvoiceNumber().trim().isEmpty()) {
            existing.setInvoiceNumber(receiveData.getInvoiceNumber().trim());
        }
        if (receiveData.getPaymentMethod() != null) {
            existing.setPaymentMethod(receiveData.getPaymentMethod());
        }
        if (receiveData.getNotes() != null) {
            existing.setNotes(receiveData.getNotes());
        }
        if (receiveData.getDiscountPercent() != null) {
            existing.setDiscountPercent(receiveData.getDiscountPercent());
        }
        if (receiveData.getDiscountAmount() != null) {
            existing.setDiscountAmount(receiveData.getDiscountAmount());
        }
        if (receiveData.getDueDate() != null) {
            existing.setDueDate(receiveData.getDueDate());
        }
        if (receiveData.getTaxAmount() != null) {
            existing.setTaxAmount(receiveData.getTaxAmount());
        }
        if (receiveData.getShippingCost() != null) {
            existing.setShippingCost(receiveData.getShippingCost());
        }
        if (receiveData.getPaidAmount() != null) {
            existing.setPaidAmount(receiveData.getPaidAmount());
        }
        if (receiveData.getChangeAmount() != null) {
            existing.setChangeAmount(receiveData.getChangeAmount());
        }
        if (receiveData.getPurchaseTime() != null && !receiveData.getPurchaseTime().isBlank()) {
            existing.setPurchaseTime(receiveData.getPurchaseTime());
        } else if (existing.getPurchaseTime() == null || existing.getPurchaseTime().isBlank()) {
            existing.setPurchaseTime(java.time.LocalTime.now().format(java.time.format.DateTimeFormatter.ofPattern("HH:mm:ss")));
        }
        if (receiveData.getOperatorName() != null && !receiveData.getOperatorName().isBlank()) {
            existing.setOperatorName(receiveData.getOperatorName());
        }

        // Update details with confirmed quantities, unit prices, discounts, batch numbers, and expiry dates
        if (receiveData.getDetails() != null && !receiveData.getDetails().isEmpty()) {
            java.util.List<PurchaseDetail> updatedDetails = new java.util.ArrayList<>();
            for (PurchaseDetail receivedDetail : receiveData.getDetails()) {
                PurchaseDetail existingDetail = existing.getDetails().stream()
                        .filter(d -> (receivedDetail.getId() != null && d.getId().equals(receivedDetail.getId())) ||
                                     (receivedDetail.getProduct() != null && d.getProduct() != null && d.getProduct().getId().equals(receivedDetail.getProduct().getId())))
                        .findFirst()
                        .orElse(null);

                if (existingDetail == null) {
                    if (receivedDetail.getProduct() == null || receivedDetail.getProduct().getId() == null) {
                        throw new RuntimeException("Produk pada detail item wajib diisi");
                    }
                    Product prod = productRepository.findById(receivedDetail.getProduct().getId())
                            .orElseThrow(() -> new RuntimeException("Produk tidak ditemukan"));
                    existingDetail = new PurchaseDetail();
                    existingDetail.setPurchase(existing);
                    existingDetail.setProduct(prod);
                }

                if (receivedDetail.getQuantity() != null) {
                    existingDetail.setQuantity(receivedDetail.getQuantity());
                }
                if (receivedDetail.getUnitPrice() != null) {
                    existingDetail.setUnitPrice(receivedDetail.getUnitPrice());
                }
                existingDetail.setDiscountPercent(receivedDetail.getDiscountPercent());
                existingDetail.setDiscountAmount(receivedDetail.getDiscountAmount());
                existingDetail.setBatchNumber(receivedDetail.getBatchNumber());
                existingDetail.setExpiryDate(receivedDetail.getExpiryDate());
                updatedDetails.add(existingDetail);
            }
            existing.getDetails().clear();
            existing.getDetails().addAll(updatedDetails);
        }

        if (receiveData.getOrderNumber() != null && !receiveData.getOrderNumber().trim().isEmpty()) {
            existing.setOrderNumber(receiveData.getOrderNumber().trim());
        } else if (existing.getOrderNumber() == null || existing.getOrderNumber().trim().isEmpty()) {
            int year = existing.getPurchaseDate() != null ? existing.getPurchaseDate().getYear() : LocalDate.now().getYear();
            existing.setOrderNumber(String.format("SP/%d/%04d", year, existing.getId()));
        }

        calculateAndNormalizePricing(existing);

        existing.setStatus("RECEIVED");
        if (receiveData.getPurchaseDate() != null) {
            existing.setPurchaseDate(receiveData.getPurchaseDate());
        } else {
            existing.setPurchaseDate(LocalDate.now()); // Fallback to now
        }

        Purchase saved = purchaseRepository.save(existing);

        // Process stock update
        processStockUpdate(saved);

        // Generate accounts payable / debt if credit method
        debtService.createDebtFromPurchase(saved);

        return saved;
    }

    public void calculateAndNormalizePricing(Purchase purchase) {
        BigDecimal sumItemsSubtotal = BigDecimal.ZERO;

        if (purchase.getDetails() != null) {
            for (PurchaseDetail detail : purchase.getDetails()) {
                detail.setPurchase(purchase);

                BigDecimal qty = detail.getQuantity() != null ? detail.getQuantity() : BigDecimal.ZERO;
                BigDecimal price = detail.getUnitPrice() != null ? detail.getUnitPrice() : BigDecimal.ZERO;
                BigDecimal gross = qty.multiply(price);

                BigDecimal discPercent = detail.getDiscountPercent() != null ? detail.getDiscountPercent() : BigDecimal.ZERO;
                BigDecimal discAmount = detail.getDiscountAmount() != null ? detail.getDiscountAmount() : BigDecimal.ZERO;

                if (discPercent.compareTo(BigDecimal.ZERO) > 0) {
                    discAmount = gross.multiply(discPercent).divide(new BigDecimal("100"), 2, java.math.RoundingMode.HALF_UP);
                    detail.setDiscountAmount(discAmount);
                } else if (discAmount.compareTo(BigDecimal.ZERO) > 0 && gross.compareTo(BigDecimal.ZERO) > 0) {
                    discPercent = discAmount.divide(gross, 4, java.math.RoundingMode.HALF_UP).multiply(new BigDecimal("100")).setScale(2, java.math.RoundingMode.HALF_UP);
                    detail.setDiscountPercent(discPercent);
                } else {
                    detail.setDiscountPercent(BigDecimal.ZERO);
                    detail.setDiscountAmount(BigDecimal.ZERO);
                }

                BigDecimal itemSubtotal = gross.subtract(detail.getDiscountAmount());
                if (itemSubtotal.compareTo(BigDecimal.ZERO) < 0) {
                    itemSubtotal = BigDecimal.ZERO;
                }
                detail.setSubtotal(itemSubtotal);

                if (qty.compareTo(BigDecimal.ZERO) > 0) {
                    detail.setNetUnitPrice(itemSubtotal.divide(qty, 2, java.math.RoundingMode.HALF_UP));
                } else {
                    detail.setNetUnitPrice(price);
                }

                sumItemsSubtotal = sumItemsSubtotal.add(itemSubtotal);
            }
        }

        purchase.setSubtotal(sumItemsSubtotal);

        BigDecimal invDiscPercent = purchase.getDiscountPercent() != null ? purchase.getDiscountPercent() : BigDecimal.ZERO;
        BigDecimal invDiscAmount = purchase.getDiscountAmount() != null ? purchase.getDiscountAmount() : BigDecimal.ZERO;

        if (invDiscPercent.compareTo(BigDecimal.ZERO) > 0) {
            invDiscAmount = sumItemsSubtotal.multiply(invDiscPercent).divide(new BigDecimal("100"), 2, java.math.RoundingMode.HALF_UP);
            purchase.setDiscountAmount(invDiscAmount);
        } else if (invDiscAmount.compareTo(BigDecimal.ZERO) > 0 && sumItemsSubtotal.compareTo(BigDecimal.ZERO) > 0) {
            invDiscPercent = invDiscAmount.divide(sumItemsSubtotal, 4, java.math.RoundingMode.HALF_UP).multiply(new BigDecimal("100")).setScale(2, java.math.RoundingMode.HALF_UP);
            purchase.setDiscountPercent(invDiscPercent);
        } else {
            purchase.setDiscountPercent(BigDecimal.ZERO);
            purchase.setDiscountAmount(BigDecimal.ZERO);
        }

        BigDecimal tax = purchase.getTaxAmount() != null ? purchase.getTaxAmount() : BigDecimal.ZERO;
        BigDecimal shipping = purchase.getShippingCost() != null ? purchase.getShippingCost() : BigDecimal.ZERO;
        purchase.setTaxAmount(tax);
        purchase.setShippingCost(shipping);

        BigDecimal finalTotal = sumItemsSubtotal
                .subtract(purchase.getDiscountAmount())
                .add(tax)
                .add(shipping);
        if (finalTotal.compareTo(BigDecimal.ZERO) < 0) {
            finalTotal = BigDecimal.ZERO;
        }
        purchase.setTotalAmount(finalTotal);

        if (purchase.getPaidAmount() != null && purchase.getPaidAmount().compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal change = purchase.getPaidAmount().subtract(finalTotal);
            purchase.setChangeAmount(change.compareTo(BigDecimal.ZERO) > 0 ? change : BigDecimal.ZERO);
        } else if (purchase.getChangeAmount() == null) {
            purchase.setChangeAmount(BigDecimal.ZERO);
        }

        if (purchase.getPurchaseTime() == null || purchase.getPurchaseTime().isBlank()) {
            purchase.setPurchaseTime(java.time.LocalTime.now().format(java.time.format.DateTimeFormatter.ofPattern("HH:mm:ss")));
        }
    }

    @Transactional
    public void processStockUpdate(Purchase purchase) {
        String supplierName = "Supplier";
        if (purchase.getSupplier() != null) {
            if (purchase.getSupplier().getName() != null && !purchase.getSupplier().getName().trim().isEmpty()) {
                supplierName = purchase.getSupplier().getName();
            } else if (purchase.getSupplier().getId() != null) {
                supplierName = supplierRepository.findById(purchase.getSupplier().getId())
                        .map(Supplier::getName)
                        .orElse("Supplier");
            }
        }

        for (PurchaseDetail detail : purchase.getDetails()) {
            BigDecimal effectivePurchasePrice = detail.getNetUnitPrice() != null 
                    ? detail.getNetUnitPrice() 
                    : (detail.getUnitPrice() != null ? detail.getUnitPrice() : BigDecimal.ZERO);

            inventoryService.recordMovement(
                    purchase.getBranch().getId(),
                    detail.getProduct().getId(),
                    "IN",
                    detail.getQuantity(),
                    detail.getBatchNumber(),
                    detail.getExpiryDate(),
                    purchase.getInvoiceNumber() != null ? purchase.getInvoiceNumber() : "PO-" + purchase.getId(),
                    "Purchase from " + supplierName,
                    effectivePurchasePrice,
                    purchase.getSupplier()
            );

            // Synchronize master product reference purchase price with latest purchase price safely
            if (detail.getProduct() != null && detail.getProduct().getId() != null && effectivePurchasePrice.compareTo(BigDecimal.ZERO) > 0) {
                productRepository.findById(detail.getProduct().getId()).ifPresent(p -> {
                    p.setPurchasePrice(effectivePurchasePrice);
                    productRepository.save(p);
                });
            }
        }
    }

    @Transactional
    public java.util.Map<String, Object> bulkImportPurchases(List<PurchaseImportDTO> dtos, Long branchId, boolean recordDebt) {
        if (branchId == null) {
            throw new IllegalArgumentException("Cabang wajib dipilih untuk import data pembelian.");
        }
        Branch branch = branchRepository.findById(branchId)
                .orElseThrow(() -> new IllegalArgumentException("Cabang tidak ditemukan."));

        List<Supplier> allSuppliers = supplierRepository.findAll();
        java.util.Map<String, Supplier> supplierByCode = new java.util.HashMap<>();
        java.util.Map<String, Supplier> supplierByName = new java.util.HashMap<>();
        for (Supplier s : allSuppliers) {
            if (s.getCode() != null && !s.getCode().isBlank()) {
                supplierByCode.put(s.getCode().trim().toLowerCase(), s);
            }
            if (s.getName() != null && !s.getName().isBlank()) {
                supplierByName.put(s.getName().trim().toLowerCase(), s);
            }
        }

        List<Purchase> existingBranchPurchases = purchaseRepository.findByBranchIdOrderByPurchaseDateDesc(branchId);
        java.util.Map<String, Purchase> existingByInvoice = new java.util.HashMap<>();
        for (Purchase p : existingBranchPurchases) {
            if (p.getInvoiceNumber() != null && !p.getInvoiceNumber().isBlank()) {
                existingByInvoice.put(p.getInvoiceNumber().trim().toLowerCase(), p);
            }
        }

        int importedCount = 0;
        int updatedCount = 0;
        int skippedCount = 0;

        for (PurchaseImportDTO dto : dtos) {
            if (dto.getInvoiceNumber() == null || dto.getInvoiceNumber().isBlank()) {
                skippedCount++;
                continue;
            }

            String invKey = dto.getInvoiceNumber().trim().toLowerCase();
            Purchase purchase = existingByInvoice.get(invKey);
            boolean isNew = (purchase == null);
            if (isNew) {
                purchase = new Purchase();
                purchase.setBranch(branch);
                purchase.setInvoiceNumber(dto.getInvoiceNumber().trim());
                purchase.setStatus("RECEIVED");
            }

            // Resolve or auto-create Supplier by code or name
            String supCode = dto.getSupplierCode() != null ? dto.getSupplierCode().trim() : "";
            String supName = dto.getSupplierName() != null ? dto.getSupplierName().trim() : "";
            Supplier supplier = null;
            if (!supCode.isEmpty()) {
                supplier = supplierByCode.get(supCode.toLowerCase());
            }
            if (supplier == null && !supName.isEmpty()) {
                supplier = supplierByName.get(supName.toLowerCase());
            }
            if (supplier == null) {
                supplier = new Supplier();
                supplier.setName(!supName.isEmpty() ? supName : (!supCode.isEmpty() ? supCode : "Supplier Import"));
                if (!supCode.isEmpty()) {
                    supplier.setCode(supCode);
                }
                supplier.setExpiryReturnMonths(3);
                supplier.setActive(true);
                supplier = supplierRepository.save(supplier);
            } else if (!supCode.isEmpty() && (supplier.getCode() == null || supplier.getCode().isBlank())) {
                supplier.setCode(supCode);
                supplier = supplierRepository.save(supplier);
            }
            if (supplier.getCode() != null && !supplier.getCode().isBlank()) {
                supplierByCode.put(supplier.getCode().trim().toLowerCase(), supplier);
            }
            supplierByName.put(supplier.getName().trim().toLowerCase(), supplier);

            purchase.setSupplier(supplier);
            purchase.setPurchaseDate(dto.getPurchaseDate() != null ? dto.getPurchaseDate() : LocalDate.now());
            purchase.setPurchaseTime(dto.getPurchaseTime());
            purchase.setDueDate(dto.getDueDate());
            purchase.setPaymentMethod(normalizePaymentMethod(dto.getPaymentMethod()));

            BigDecimal total = dto.getTotalAmount() != null ? dto.getTotalAmount() : BigDecimal.ZERO;
            BigDecimal discPct = dto.getDiscountPercent() != null ? dto.getDiscountPercent() : BigDecimal.ZERO;
            BigDecimal discAmt = dto.getDiscountAmount() != null ? dto.getDiscountAmount() : BigDecimal.ZERO;
            BigDecimal tax = dto.getTaxAmount() != null ? dto.getTaxAmount() : BigDecimal.ZERO;
            BigDecimal ship = dto.getShippingCost() != null ? dto.getShippingCost() : BigDecimal.ZERO;
            BigDecimal subtotal = total.add(discAmt).subtract(tax).subtract(ship);
            if (subtotal.compareTo(BigDecimal.ZERO) < 0) subtotal = total;

            purchase.setSubtotal(subtotal);
            purchase.setDiscountPercent(discPct);
            purchase.setDiscountAmount(discAmt);
            purchase.setTaxAmount(tax);
            purchase.setShippingCost(ship);
            purchase.setTotalAmount(total);
            purchase.setPaidAmount(dto.getPaidAmount() != null ? dto.getPaidAmount() : BigDecimal.ZERO);
            purchase.setChangeAmount(dto.getChangeAmount() != null ? dto.getChangeAmount() : BigDecimal.ZERO);
            purchase.setOrderNumber(dto.getOrderNumber());
            purchase.setOperatorName(dto.getOperatorName());
            if (dto.getNotes() != null && !dto.getNotes().isBlank()) {
                purchase.setNotes(dto.getNotes());
            } else if (isNew) {
                purchase.setNotes("Import faktur pembelian" + (dto.getOperatorName() != null ? " (Operator: " + dto.getOperatorName() + ")" : ""));
            }

            Purchase saved = purchaseRepository.save(purchase);
            existingByInvoice.put(invKey, saved);

            if (isNew) {
                importedCount++;
                if (recordDebt && "HUTANG".equalsIgnoreCase(saved.getPaymentMethod())) {
                    debtService.createDebtFromPurchase(saved);
                }
            } else {
                updatedCount++;
            }
        }

        return java.util.Map.of(
                "importedCount", importedCount,
                "updatedCount", updatedCount,
                "skippedCount", skippedCount
        );
    }

    private String normalizePaymentMethod(String raw) {
        if (raw == null || raw.isBlank()) return "CASH";
        String upper = raw.trim().toUpperCase();
        if (upper.contains("TRANSFER") || upper.contains("BANK") || upper.contains("TF")) return "TRANSFER";
        if (upper.contains("KREDIT") || upper.contains("HUTANG") || upper.contains("TEMPO") || upper.contains("CREDIT")) return "HUTANG";
        return "CASH";
    }
}
