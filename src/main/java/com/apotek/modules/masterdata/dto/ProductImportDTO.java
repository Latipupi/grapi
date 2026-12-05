package com.apotek.modules.masterdata.dto;
import com.apotek.modules.masterdata.model.*;

import lombok.Data;
import java.math.BigDecimal;
import java.util.List;

@Data
public class ProductImportDTO {
    private String name;
    private String sku;
    private String barcode;
    private String categoryName;
    private String supplierName;
    private String description;
    private BigDecimal initialStock;
    private BigDecimal purchasePrice;
    private String batchNumber;
    private java.time.LocalDate expiryDate;
    private List<UnitDTO> units;

    @Data
    public static class UnitDTO {
        private String unitName;
        private BigDecimal pricePerUnit;
        private int conversionToBase;
        private boolean baseUnit;
        private List<PriceDTO> additionalPrices;
    }

    @Data
    public static class PriceDTO {
        private String priceLabel;
        private BigDecimal price;
    }
}
