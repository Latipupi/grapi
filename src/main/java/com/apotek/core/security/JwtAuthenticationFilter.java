package com.apotek.core.security;

import com.apotek.modules.auth.model.Tenant;
import com.apotek.modules.auth.repository.TenantRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserDetailsService userDetailsService;
    private final TenantRepository tenantRepository;

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {
        final String requestPath = request.getRequestURI();
        if ("/api/v1/auth/login".equals(requestPath) || "/api/v1/auth/register".equals(requestPath)) {
            TenantContext.clear();
            filterChain.doFilter(request, response);
            return;
        }
        final String authHeader = request.getHeader("Authorization");
        final String jwt;
        final String username;
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }
        jwt = authHeader.substring(7);
        boolean blockedBySubscription = false;
        try {
            username = jwtService.extractUsername(jwt);
            String tenantId = jwtService.extractTenantId(jwt);
            if (tenantId != null) {
                TenantContext.setCurrentTenant(tenantId);
            }
            if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                UserDetails userDetails = this.userDetailsService.loadUserByUsername(username);
                if (jwtService.isTokenValid(jwt, userDetails)) {
                    // Enforce backend paywall & tenant active status for protected non-SYSTEM API endpoints
                    String path = request.getRequestURI();
                    if (tenantId != null && !"SYSTEM".equals(tenantId)
                            && path.startsWith("/api/") && !path.startsWith("/api/v1/auth/")) {
                        Tenant tenant = tenantRepository.findById(tenantId).orElse(null);
                        if (tenant == null || !tenant.isActive()) {
                            writeJsonError(response, HttpServletResponse.SC_FORBIDDEN,
                                    "TENANT_SUSPENDED", "SUSPENDED",
                                    "Akun apotek Anda sedang dinonaktifkan. Silakan hubungi Administrator.");
                            blockedBySubscription = true;
                            return;
                        }
                        boolean isExpired = tenant.getExpiredAt() != null
                                && tenant.getExpiredAt().isBefore(LocalDateTime.now());
                        if (isExpired || !"ACTIVE".equalsIgnoreCase(tenant.getBillingStatus())) {
                            String effectiveStatus = isExpired ? "EXPIRED" : tenant.getBillingStatus();
                            writeJsonError(response, 402,
                                    "SUBSCRIPTION_REQUIRED", effectiveStatus,
                                    "PENDING".equalsIgnoreCase(effectiveStatus)
                                            ? "Akun apotek Anda masih menunggu aktivasi dari Administrator."
                                            : "Masa aktif langganan apotek Anda telah berakhir. Silakan perpanjang langganan.");
                            blockedBySubscription = true;
                            return;
                        }
                    }

                    UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                            userDetails,
                            null,
                            userDetails.getAuthorities()
                    );
                    authToken.setDetails(
                            new WebAuthenticationDetailsSource().buildDetails(request)
                    );
                    SecurityContextHolder.getContext().setAuthentication(authToken);
                }
            }
        } catch (Exception e) {
            // Token is expired, signature is invalid, or malformed:
            // Clear context so Spring Security authenticationEntryPoint returns 401
            SecurityContextHolder.clearContext();
        } finally {
            try {
                if (!blockedBySubscription) {
                    filterChain.doFilter(request, response);
                }
            } finally {
                TenantContext.clear();
            }
        }
    }

    private void writeJsonError(
            HttpServletResponse response,
            int status,
            String errorCode,
            String billingStatus,
            String message
    ) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write(
                "{\"error\":\"" + errorCode + "\",\"billingStatus\":\"" + billingStatus + "\",\"message\":\"" + message + "\"}"
        );
    }
}
