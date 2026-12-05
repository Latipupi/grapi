package com.apotek.core.config;

import com.apotek.modules.auth.model.Role;
import com.apotek.modules.auth.model.Tenant;
import com.apotek.modules.auth.repository.TenantRepository;
import com.apotek.modules.auth.model.User;
import com.apotek.modules.auth.repository.UserRepository;
import com.apotek.modules.masterdata.model.Branch;
import com.apotek.modules.masterdata.repository.BranchRepository;
import com.apotek.modules.inventory.model.Inventory;
import com.apotek.modules.inventory.repository.InventoryRepository;
import com.apotek.modules.inventory.model.InventoryBatch;
import com.apotek.modules.inventory.repository.InventoryBatchRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.List;

@Configuration
@RequiredArgsConstructor
public class DataInitializer {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final BranchRepository branchRepository;
    private final TenantRepository tenantRepository;
    private final InventoryRepository inventoryRepository;
    private final InventoryBatchRepository inventoryBatchRepository;

    @Value("${application.admin.initial-password:}")
    private String adminInitialPassword;

    @Bean
    public CommandLineRunner initData() {
        return args -> {
            // 1. Check / Create tenant SYSTEM jika belum ada
            if (tenantRepository.findById("SYSTEM").isEmpty()) {
                Tenant tenant = Tenant.builder()
                        .id("SYSTEM")
                        .name("SYSTEM")
                        .subscriptionPlan("PRO_UNLIMITED")
                        .billingStatus("ACTIVE")
                        .expiredAt(LocalDateTime.parse("2126-05-24T00:00:00"))
                        .maxUsers(9999)
                        .maxBranches(9999)
                        .price(java.math.BigDecimal.ZERO)
                        .whatsappNumber("6285221081755")
                        .build();
                tenantRepository.save(tenant);
                log.info("Default tenant created: SYSTEM");
            } else {
                // Update nomor WhatsApp ke nomor baru Anda jika masih menggunakan nomor bawaan lama
                Tenant systemTenant = tenantRepository.findById("SYSTEM").get();
                if ("628123456789".equals(systemTenant.getWhatsappNumber())) {
                    systemTenant.setWhatsappNumber("6285221081755");
                    tenantRepository.save(systemTenant);
                    log.info("Updated SYSTEM tenant default WhatsApp number.");
                }
            }

            // 2. Check / Create user admin secara independen (gunakan ADMIN_INITIAL_PASSWORD dari env)
            if (userRepository.findByUsername("admin").isEmpty()) {
                String passwordToUse = adminInitialPassword;
                if (passwordToUse == null || passwordToUse.isBlank()) {
                    byte[] randomBytes = new byte[18];
                    new SecureRandom().nextBytes(randomBytes);
                    passwordToUse = Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
                    log.warn("ADMIN_INITIAL_PASSWORD tidak diset. Akun 'admin' dibuat dengan password acak satu kali. "
                            + "Set env ADMIN_INITIAL_PASSWORD sebelum inisialisasi pertama atau reset via database.");
                }
                User admin = User.builder()
                        .username("admin")
                        .tenantId("SYSTEM")
                        .password(passwordEncoder.encode(passwordToUse))
                        .email("admin@apotek.com")
                        .fullName("Administrator")
                        .role(Role.ADMIN)
                        .build();
                userRepository.save(admin);
                log.info("Default admin user created for tenant SYSTEM.");
            }

            // 3. Database Healing: Auto-synchronize inventory stockQuantity with detailed inventory_batches
            log.info("HEALING ENGINE: Synchronizing inventory stock with batches...");
            List<Inventory> allInventory = inventoryRepository.findAll();
            for (Inventory inv : allInventory) {
                List<InventoryBatch> batches = inventoryBatchRepository.findByBranchIdAndProductIdOrderByExpiryDateAsc(
                        inv.getBranch().getId(), inv.getProduct().getId()
                );
                
                BigDecimal batchSum = batches.stream()
                        .map(InventoryBatch::getCurrentQuantity)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);
                
                if (inv.getStockQuantity().compareTo(batchSum) != 0) {
                    System.out.println("HEALING MISMATCH: Product: " + inv.getProduct().getName() + 
                            " | Branch: " + inv.getBranch().getName() + 
                            " | Inventory Stock: " + inv.getStockQuantity() + 
                            " | Batches Sum: " + batchSum);
                    
                    BigDecimal diff = inv.getStockQuantity().subtract(batchSum);
                    
                    InventoryBatch initialBatch = batches.stream()
                            .filter(b -> "INITIAL".equalsIgnoreCase(b.getBatchNumber()))
                            .findFirst()
                            .orElse(null);
                    
                    if (initialBatch != null) {
                        initialBatch.setCurrentQuantity(initialBatch.getCurrentQuantity().add(diff));
                        inventoryBatchRepository.save(initialBatch);
                        System.out.println("  -> Synchronized: Updated existing INITIAL batch quantity. New batch quantity: " + initialBatch.getCurrentQuantity());
                    } else {
                        InventoryBatch newBatch = InventoryBatch.builder()
                                .branch(inv.getBranch())
                                .product(inv.getProduct())
                                .batchNumber("INITIAL")
                                .expiryDate(LocalDate.now().plusYears(1))
                                .currentQuantity(diff)
                                .purchasePrice(BigDecimal.ZERO)
                                .tenantId(inv.getTenantId())
                                .build();
                        inventoryBatchRepository.save(newBatch);
                        System.out.println("  -> Synchronized: Created new INITIAL batch with quantity " + diff);
                    }
                }
            }
            System.out.println("==================================================");
            System.out.println("HEALING ENGINE: Done checking all products.");
            System.out.println("==================================================");
        };
    }
}
