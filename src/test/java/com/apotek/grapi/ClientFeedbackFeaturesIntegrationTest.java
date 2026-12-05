package com.apotek.grapi;

import com.apotek.core.security.TenantContext;
import com.apotek.modules.inventory.service.InventoryService;
import com.apotek.modules.masterdata.controller.ProductController;
import com.apotek.modules.masterdata.dto.ProductImportDTO;
import com.apotek.modules.masterdata.model.Branch;
import com.apotek.modules.masterdata.model.Product;
import com.apotek.modules.masterdata.model.Supplier;
import com.apotek.modules.masterdata.repository.BranchRepository;
import com.apotek.modules.masterdata.repository.ProductRepository;
import com.apotek.modules.masterdata.repository.SupplierRepository;
import com.apotek.modules.purchasing.dto.PurchaseImportDTO;
import com.apotek.modules.purchasing.model.Purchase;
import com.apotek.modules.purchasing.model.PurchaseDetail;
import com.apotek.modules.purchasing.service.PurchasingService;
import com.apotek.modules.reports.controller.DashboardController;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
public class ClientFeedbackFeaturesIntegrationTest {

    @Autowired
    private PurchasingService purchasingService;

    @Autowired
    private ProductController productController;

    @Autowired
    private DashboardController dashboardController;

    @Autowired
    private InventoryService inventoryService;

    @Autowired
    private BranchRepository branchRepository;

    @Autowired
    private SupplierRepository supplierRepository;

    @Autowired
    private ProductRepository productRepository;

    @Test
    @Transactional
    @WithMockUser(username = "admin", roles = {"ADMIN"})
    public void testPbfExpiryNotificationsAndSpAutoFillAndBulkImports() {
        TenantContext.setCurrentTenant("SYSTEM");

        List<Branch> branches = branchRepository.findAll();
        assertFalse(branches.isEmpty(), "Minimal harus ada 1 cabang di database");
        Branch branch = branches.get(0);

        // 1. Test PBF custom expiry return months (6 months) & in-app notifications
        Supplier pbf = new Supplier();
        pbf.setName("PT Test PBF 6 Bulan");
        pbf.setCode("PBF-TEST-6M");
        pbf.setExpiryReturnMonths(6);
        pbf.setActive(true);
        pbf = supplierRepository.save(pbf);

        // 2. Test Product Bulk Import + Upsert + Batch/Expiry
        ProductImportDTO.UnitDTO baseUnit = new ProductImportDTO.UnitDTO();
        baseUnit.setUnitName("Tablet");
        baseUnit.setPricePerUnit(new BigDecimal("2000"));
        baseUnit.setConversionToBase(1);
        baseUnit.setBaseUnit(true);

        ProductImportDTO prodDto = new ProductImportDTO();
        prodDto.setName("Obat Uji PBF 500mg");
        prodDto.setSku("SKU-UJI-PBF-01");
        prodDto.setCategoryName("Obat Keras");
        prodDto.setSupplierName(pbf.getName());
        prodDto.setPurchasePrice(new BigDecimal("1200"));
        prodDto.setInitialStock(new BigDecimal("50"));
        prodDto.setBatchNumber("BATCH-PBF-5M");
        // 5 months from now -> SAFE for 3-month default, but NEAR_EXP_PBF for 6-month PBF!
        prodDto.setExpiryDate(LocalDate.now().plusMonths(5));
        prodDto.setUnits(List.of(baseUnit));

        List<Product> importedProducts = productController.bulkCreate(List.of(prodDto), branch.getId()).getBody();
        assertNotNull(importedProducts);
        assertEquals(1, importedProducts.size());
        Product savedProd = importedProducts.get(0);

        // Re-import same SKU -> should upsert, not fail
        prodDto.setPurchasePrice(new BigDecimal("1300"));
        prodDto.setInitialStock(BigDecimal.ZERO);
        List<Product> upsertedProducts = productController.bulkCreate(List.of(prodDto), branch.getId()).getBody();
        assertNotNull(upsertedProducts);
        assertEquals(savedProd.getId(), upsertedProducts.get(0).getId());

        // Verify notification endpoint picks up this batch under the 6-month PBF rule
        DashboardController.NotificationResponse notif = dashboardController.getNotifications(branch.getId());
        assertNotNull(notif);
        boolean foundPbfNotif = notif.getExpiryNotifications().stream()
                .anyMatch(n -> "BATCH-PBF-5M".equals(n.getBatchNumber())
                        && "NEAR_EXP_PBF".equals(n.getStatus())
                        && n.getPbfReturnMonths() == 6);
        assertTrue(foundPbfNotif, "Batch dengan ED 5 bulan lagi harus muncul di notifikasi untuk PBF batas retur 6 bulan");

        // 3. Test Draft SP creation -> Drafts listing -> Receive Invoice from SP
        Purchase sp = new Purchase();
        sp.setSupplier(pbf);
        sp.setBranch(branch);
        sp.setPurchaseDate(LocalDate.now());
        sp.setStatus("DRAFT");
        sp.setPaymentMethod("TRANSFER");
        PurchaseDetail spDetail = new PurchaseDetail();
        spDetail.setProduct(savedProd);
        spDetail.setQuantity(new BigDecimal("20"));
        spDetail.setUnitPrice(new BigDecimal("1200"));
        sp.addDetail(spDetail);

        Purchase createdSp = purchasingService.createPurchase(sp);
        assertEquals("DRAFT", createdSp.getStatus());

        List<Purchase> drafts = purchasingService.getDrafts(branch.getId());
        assertTrue(drafts.stream().anyMatch(d -> d.getId().equals(createdSp.getId())));

        Purchase receivePayload = new Purchase();
        receivePayload.setInvoiceNumber("INV-FROM-SP-TEST");
        receivePayload.setPaymentMethod("TRANSFER");
        receivePayload.setPurchaseDate(LocalDate.now());
        PurchaseDetail recDetail = new PurchaseDetail();
        recDetail.setProduct(savedProd);
        recDetail.setQuantity(new BigDecimal("20"));
        recDetail.setUnitPrice(new BigDecimal("1400")); // price increased!
        recDetail.setBatchNumber("BATCH-SP-001");
        recDetail.setExpiryDate(LocalDate.now().plusYears(2));
        receivePayload.setDetails(List.of(recDetail));

        Purchase received = purchasingService.receivePurchase(createdSp.getId(), receivePayload);
        assertEquals("RECEIVED", received.getStatus());
        assertEquals("INV-FROM-SP-TEST", received.getInvoiceNumber());
        assertNotNull(received.getOrderNumber());

        // 4. Test Bulk Import Purchases matching exact client 17-column CSV format
        PurchaseImportDTO pImport = new PurchaseImportDTO();
        pImport.setInvoiceNumber("E261122762");
        pImport.setPurchaseDate(LocalDate.of(2026, 11, 23));
        pImport.setPurchaseTime("06:07:52");
        pImport.setPaymentMethod("Transfer");
        pImport.setDueDate(LocalDate.of(2026, 11, 23));
        pImport.setSupplierCode("SPL001");
        pImport.setSupplierName("Pt Carmela Gustavindo");
        pImport.setTotalAmount(new BigDecimal("288676.55"));
        pImport.setDiscountPercent(BigDecimal.ZERO);
        pImport.setDiscountAmount(BigDecimal.ZERO);
        pImport.setTaxAmount(new BigDecimal("28607.59"));
        pImport.setShippingCost(BigDecimal.ZERO);
        pImport.setPaidAmount(new BigDecimal("288700.0"));
        pImport.setChangeAmount(new BigDecimal("23.45"));
        pImport.setOrderNumber("NSP0008");
        pImport.setOperatorName("Master");

        Map<String, Object> importRes1 = purchasingService.bulkImportPurchases(List.of(pImport), branch.getId(), false);
        assertEquals(1, importRes1.get("importedCount"));
        assertEquals(0, importRes1.get("updatedCount"));

        // Re-import same invoice -> should upsert (updatedCount = 1, importedCount = 0)
        Map<String, Object> importRes2 = purchasingService.bulkImportPurchases(List.of(pImport), branch.getId(), false);
        assertEquals(0, importRes2.get("importedCount"));
        assertEquals(1, importRes2.get("updatedCount"));
    }
}
