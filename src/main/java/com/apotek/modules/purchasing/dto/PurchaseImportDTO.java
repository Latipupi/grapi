package com.apotek.modules.purchasing.dto;

import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDate;

@Data
public class PurchaseImportDTO {
    private String invoiceNumber;     // faktur
    private LocalDate purchaseDate;   // tanggal
    private String purchaseTime;      // waktu
    private String paymentMethod;     // tunai_kredit (CASH, TRANSFER, HUTANG)
    private Integer creditDays;       // nhari
    private LocalDate dueDate;        // jatuh_tempo
    private String supplierCode;      // kode_suplier
    private String supplierName;      // suplier
    private BigDecimal totalAmount;   // total
    private BigDecimal discountPercent; // dikson_persen
    private BigDecimal discountAmount;  // diskon
    private BigDecimal taxAmount;       // ppn
    private BigDecimal shippingCost;    // ongkos
    private BigDecimal paidAmount;      // bayar
    private BigDecimal changeAmount;    // kembali
    private String orderNumber;       // no_pesanan
    private String operatorName;      // operator
    private String notes;
}
