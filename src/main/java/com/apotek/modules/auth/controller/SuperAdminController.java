package com.apotek.modules.auth.controller;
import com.apotek.modules.auth.model.*;
import com.apotek.modules.auth.repository.*;

import lombok.Builder;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/super-admin")
@RequiredArgsConstructor
public class SuperAdminController {

    private final TenantRepository tenantRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    private void validateSuperAdmin() {
        String currentTenant = com.apotek.core.security.TenantContext.getCurrentTenant();
        if (!"SYSTEM".equals(currentTenant)) {
            throw new org.springframework.security.access.AccessDeniedException("Hanya Super Admin yang diizinkan mengakses menu ini");
        }
    }

    @GetMapping("/tenants")
    @PreAuthorize("hasAnyRole('ADMIN', 'OWNER')")
    public ResponseEntity<?> getAllTenants() {
        validateSuperAdmin();
        return ResponseEntity.ok(tenantRepository.findAll());
    }

    @GetMapping("/stats")
    @PreAuthorize("hasAnyRole('ADMIN', 'OWNER')")
    public ResponseEntity<?> getStats() {
        validateSuperAdmin();
        List<Tenant> tenants = tenantRepository.findAll();
        
        long totalTenants = tenants.size() - 1; // Exclude 'SYSTEM'
        long activeTenants = 0;
        long expiredTenants = 0;
        BigDecimal mrr = BigDecimal.ZERO;

        for (Tenant tenant : tenants) {
            if ("SYSTEM".equals(tenant.getId())) continue;
            
            if (tenant.isActive()) {
                activeTenants++;
            }
            if ("EXPIRED".equals(tenant.getBillingStatus()) || (tenant.getExpiredAt() != null && tenant.getExpiredAt().isBefore(LocalDateTime.now()))) {
                expiredTenants++;
            }
            if ("ACTIVE".equals(tenant.getBillingStatus()) && tenant.isActive()) {
                mrr = mrr.add(tenant.getPrice());
            }
        }

        return ResponseEntity.ok(SuperAdminStats.builder()
                .totalTenants(totalTenants)
                .activeTenants(activeTenants)
                .expiredTenants(expiredTenants)
                .monthlyRecurringRevenue(mrr)
                .build());
    }

    @PutMapping("/tenants/{id}/billing")
    @PreAuthorize("hasAnyRole('ADMIN', 'OWNER')")
    public ResponseEntity<?> updateBilling(
            @PathVariable String id,
            @RequestBody BillingUpdateRequest request
    ) {
        validateSuperAdmin();
        return tenantRepository.findById(id)
                .map(tenant -> {
                    LocalDateTime now = LocalDateTime.now();
                    String previousStatus = tenant.getBillingStatus();
                    String plan = request.getSubscriptionPlan() != null ? request.getSubscriptionPlan() : tenant.getSubscriptionPlan();
                    String nextStatus = request.getBillingStatus() != null ? request.getBillingStatus() : tenant.getBillingStatus();
                    LocalDateTime nextExpiredAt = request.getExpiredAt() != null ? request.getExpiredAt() : tenant.getExpiredAt();

                    if ("ACTIVE".equalsIgnoreCase(nextStatus) && request.isActive()) {
                        boolean expiredOrMissing = nextExpiredAt == null || nextExpiredAt.isBefore(now);
                        if (expiredOrMissing) {
                            nextExpiredAt = "FREE_TRIAL".equalsIgnoreCase(plan) ? now.plusDays(14) : now.plusDays(30);
                        } else if ("PENDING".equalsIgnoreCase(previousStatus) && "FREE_TRIAL".equalsIgnoreCase(plan)
                                && nextExpiredAt.isBefore(now.plusDays(13))) {
                            nextExpiredAt = now.plusDays(14);
                        }
                    } else if (nextExpiredAt == null) {
                        nextExpiredAt = now.plusDays(14);
                    }

                    tenant.setSubscriptionPlan(plan);
                    tenant.setBillingStatus(nextStatus);
                    tenant.setExpiredAt(nextExpiredAt);
                    tenant.setMaxUsers(request.getMaxUsers());
                    tenant.setMaxBranches(request.getMaxBranches());
                    tenant.setPrice(request.getPrice());
                    tenant.setActive(request.isActive());
                    
                    Tenant saved = tenantRepository.save(tenant);
                    return ResponseEntity.ok(saved);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/tenants/{id}/activate")
    @PreAuthorize("hasAnyRole('ADMIN', 'OWNER')")
    public ResponseEntity<?> activateTenant(@PathVariable String id) {
        validateSuperAdmin();
        return tenantRepository.findById(id)
                .map(tenant -> {
                    LocalDateTime now = LocalDateTime.now();
                    String previousStatus = tenant.getBillingStatus();
                    tenant.setActive(true);
                    tenant.setBillingStatus("ACTIVE");

                    boolean isTrial = "FREE_TRIAL".equalsIgnoreCase(tenant.getSubscriptionPlan());
                    boolean expiredOrMissing = tenant.getExpiredAt() == null || tenant.getExpiredAt().isBefore(now);
                    if (expiredOrMissing || "PENDING".equalsIgnoreCase(previousStatus)) {
                        tenant.setExpiredAt(isTrial ? now.plusDays(14) : now.plusDays(30));
                    }

                    Tenant saved = tenantRepository.save(tenant);
                    return ResponseEntity.ok(saved);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/tenants/{id}/suspend")
    @PreAuthorize("hasAnyRole('ADMIN', 'OWNER')")
    public ResponseEntity<?> suspendTenant(
            @PathVariable String id,
            @RequestParam boolean active
    ) {
        validateSuperAdmin();
        return tenantRepository.findById(id)
                .map(tenant -> {
                    LocalDateTime now = LocalDateTime.now();
                    String previousStatus = tenant.getBillingStatus();
                    tenant.setActive(active);
                    if (!active) {
                        tenant.setBillingStatus("SUSPENDED");
                    } else {
                        tenant.setBillingStatus("ACTIVE");
                        boolean isTrial = "FREE_TRIAL".equalsIgnoreCase(tenant.getSubscriptionPlan());
                        boolean expiredOrMissing = tenant.getExpiredAt() == null || tenant.getExpiredAt().isBefore(now);
                        if (expiredOrMissing || "PENDING".equalsIgnoreCase(previousStatus)) {
                            tenant.setExpiredAt(isTrial ? now.plusDays(14) : now.plusDays(30));
                        }
                    }
                    Tenant saved = tenantRepository.save(tenant);
                    return ResponseEntity.ok(saved);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/tenants/{id}/reset-owner-password")
    @PreAuthorize("hasAnyRole('ADMIN', 'OWNER')")
    public ResponseEntity<?> resetOwnerPassword(
            @PathVariable String id,
            @RequestBody ResetPasswordRequest request
    ) {
        validateSuperAdmin();
        if ("SYSTEM".equals(id)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Tidak dapat mereset akun SYSTEM dari endpoint ini."));
        }
        if (request.getNewPassword() == null || request.getNewPassword().trim().length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("message", "Password baru minimal 6 karakter."));
        }
        if (!tenantRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }

        String previousTenant = com.apotek.core.security.TenantContext.getCurrentTenant();
        try {
            com.apotek.core.security.TenantContext.setCurrentTenant(id);
            List<User> owners = userRepository.findByTenantIdAndRole(id, Role.OWNER);
            if (owners.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Akun Owner untuk tenant '" + id + "' tidak ditemukan."));
            }
            User owner = owners.get(0);
            owner.setPassword(passwordEncoder.encode(request.getNewPassword().trim()));
            userRepository.save(owner);
            return ResponseEntity.ok(Map.of(
                    "message", "Password Owner (" + owner.getUsername() + ") berhasil direset.",
                    "username", owner.getUsername()
            ));
        } finally {
            com.apotek.core.security.TenantContext.setCurrentTenant(previousTenant);
        }
    }

    @Data
    @Builder
    public static class SuperAdminStats {
        private long totalTenants;
        private long activeTenants;
        private long expiredTenants;
        private BigDecimal monthlyRecurringRevenue;
    }

    @Data
    public static class BillingUpdateRequest {
        private String subscriptionPlan;
        private String billingStatus;
        private LocalDateTime expiredAt;
        private int maxUsers;
        private int maxBranches;
        private BigDecimal price;
        private boolean active;
    }

    @Data
    public static class ResetPasswordRequest {
        private String newPassword;
    }
}
