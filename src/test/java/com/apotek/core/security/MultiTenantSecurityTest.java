package com.apotek.core.security;

import com.apotek.modules.auth.model.Role;
import com.apotek.modules.auth.model.Tenant;
import com.apotek.modules.auth.model.User;
import com.apotek.modules.auth.repository.TenantRepository;
import com.apotek.modules.masterdata.model.Product;
import jakarta.servlet.FilterChain;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.Signature;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.repository.CrudRepository;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class MultiTenantSecurityTest {

    @AfterEach
    void cleanup() {
        TenantContext.clear();
        SecurityContextHolder.clearContext();
    }

    @Test
    void jwtServiceRejectsBlankSecretInProdProfile() {
        MockEnvironment env = new MockEnvironment().withProperty("spring.profiles.active", "prod");
        env.setActiveProfiles("prod");
        JwtService jwtService = new JwtService(env);
        ReflectionTestUtils.setField(jwtService, "secretKey", "");
        ReflectionTestUtils.setField(jwtService, "jwtExpiration", 86400000L);

        assertThrows(IllegalStateException.class, jwtService::initSigningKey);
    }

    @Test
    void jwtServiceRejectsShortSecret() {
        MockEnvironment env = new MockEnvironment();
        JwtService jwtService = new JwtService(env);
        ReflectionTestUtils.setField(jwtService, "secretKey", Base64.getEncoder().encodeToString("too-short".getBytes()));
        ReflectionTestUtils.setField(jwtService, "jwtExpiration", 86400000L);

        assertThrows(IllegalStateException.class, jwtService::initSigningKey);
    }

    @Test
    void jwtServiceGeneratesEphemeralKeyInDevAndValidatesToken() {
        MockEnvironment env = new MockEnvironment();
        JwtService jwtService = new JwtService(env);
        ReflectionTestUtils.setField(jwtService, "secretKey", "");
        ReflectionTestUtils.setField(jwtService, "jwtExpiration", 86400000L);
        jwtService.initSigningKey();

        User user = User.builder()
                .username("owner_a")
                .tenantId("apotek_a")
                .role(Role.OWNER)
                .password("encoded")
                .email("a@example.com")
                .build();

        String token = jwtService.generateToken(user);
        assertEquals("owner_a", jwtService.extractUsername(token));
        assertEquals("apotek_a", jwtService.extractTenantId(token));
        assertTrue(jwtService.isTokenValid(token, user));
    }

    @Test
    void tenantAspectBlocksCrossTenantFindById() throws Throwable {
        TenantFilterAspect aspect = new TenantFilterAspect();
        Product productOfB = new Product();
        productOfB.setId(99L);
        productOfB.setName("Paracetamol B");
        productOfB.setTenantId("apotek_b");

        ProceedingJoinPoint pjp = mock(ProceedingJoinPoint.class);
        when(pjp.proceed()).thenReturn(Optional.of(productOfB));
        when(pjp.getThis()).thenReturn(mock(CrudRepository.class));

        TenantContext.setCurrentTenant("apotek_a");
        Object result = aspect.guardFindById(pjp);

        assertEquals(Optional.empty(), result);
    }

    @Test
    void tenantAspectAllowsSameTenantFindById() throws Throwable {
        TenantFilterAspect aspect = new TenantFilterAspect();
        Product productOfA = new Product();
        productOfA.setId(10L);
        productOfA.setName("Paracetamol A");
        productOfA.setTenantId("apotek_a");

        ProceedingJoinPoint pjp = mock(ProceedingJoinPoint.class);
        when(pjp.proceed()).thenReturn(Optional.of(productOfA));
        when(pjp.getThis()).thenReturn(mock(CrudRepository.class));

        TenantContext.setCurrentTenant("apotek_a");
        Object result = aspect.guardFindById(pjp);

        assertTrue(result instanceof Optional<?> opt && opt.isPresent());
    }

    @Test
    void tenantAspectOverwritesMassAssignedTenantIdOnNewEntitySave() throws Throwable {
        TenantFilterAspect aspect = new TenantFilterAspect();
        User injectedUser = User.builder()
                .username("attacker")
                .tenantId("SYSTEM") // attempted privilege escalation
                .role(Role.ADMIN)
                .build();

        ProceedingJoinPoint pjp = mock(ProceedingJoinPoint.class);
        Signature sig = mock(Signature.class);
        when(sig.getName()).thenReturn("save");
        when(pjp.getSignature()).thenReturn(sig);
        when(pjp.getArgs()).thenReturn(new Object[]{injectedUser});
        when(pjp.getThis()).thenReturn(mock(CrudRepository.class));
        when(pjp.proceed()).thenReturn(injectedUser);

        TenantContext.setCurrentTenant("apotek_a");
        aspect.guardWriteOperations(pjp);

        assertEquals("apotek_a", injectedUser.getTenantId());
    }

    @Test
    void tenantAspectBlocksCrossTenantUpdateAndDelete() throws Throwable {
        TenantFilterAspect aspect = new TenantFilterAspect();
        Product existingOfB = new Product();
        existingOfB.setId(55L);
        existingOfB.setTenantId("apotek_b");

        ProceedingJoinPoint pjp = mock(ProceedingJoinPoint.class);
        Signature sig = mock(Signature.class);
        when(sig.getName()).thenReturn("save");
        when(pjp.getSignature()).thenReturn(sig);
        when(pjp.getArgs()).thenReturn(new Object[]{existingOfB});
        when(pjp.getThis()).thenReturn(mock(CrudRepository.class));

        TenantContext.setCurrentTenant("apotek_a");
        assertThrows(AccessDeniedException.class, () -> aspect.guardWriteOperations(pjp));
    }

    @Test
    void jwtFilterBlocksExpiredTenantWith402() throws Exception {
        JwtService jwtService = new JwtService(new MockEnvironment());
        ReflectionTestUtils.setField(jwtService, "secretKey", "");
        ReflectionTestUtils.setField(jwtService, "jwtExpiration", 86400000L);
        jwtService.initSigningKey();

        User user = User.builder()
                .username("owner_expired")
                .tenantId("apotek_exp")
                .role(Role.OWNER)
                .password("encoded")
                .email("exp@example.com")
                .build();
        String token = jwtService.generateToken(user);

        UserDetailsService uds = mock(UserDetailsService.class);
        when(uds.loadUserByUsername("owner_expired")).thenReturn(user);

        Tenant expiredTenant = Tenant.builder()
                .id("apotek_exp")
                .name("Apotek Expired")
                .active(true)
                .billingStatus("ACTIVE")
                .expiredAt(LocalDateTime.now().minusDays(1))
                .build();

        TenantRepository tenantRepo = mock(TenantRepository.class);
        when(tenantRepo.findById("apotek_exp")).thenReturn(Optional.of(expiredTenant));

        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(jwtService, uds, tenantRepo);

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/products");
        request.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        assertEquals(402, response.getStatus());
        assertTrue(response.getContentAsString().contains("EXPIRED"));
        verify(chain, never()).doFilter(any(), any());
    }

    @Test
    void jwtFilterBlocksSuspendedTenantWith403() throws Exception {
        JwtService jwtService = new JwtService(new MockEnvironment());
        ReflectionTestUtils.setField(jwtService, "secretKey", "");
        ReflectionTestUtils.setField(jwtService, "jwtExpiration", 86400000L);
        jwtService.initSigningKey();

        User user = User.builder()
                .username("owner_susp")
                .tenantId("apotek_susp")
                .role(Role.OWNER)
                .password("encoded")
                .email("susp@example.com")
                .build();
        String token = jwtService.generateToken(user);

        UserDetailsService uds = mock(UserDetailsService.class);
        when(uds.loadUserByUsername("owner_susp")).thenReturn(user);

        Tenant suspendedTenant = Tenant.builder()
                .id("apotek_susp")
                .name("Apotek Suspended")
                .active(false)
                .billingStatus("SUSPENDED")
                .expiredAt(LocalDateTime.now().plusDays(10))
                .build();

        TenantRepository tenantRepo = mock(TenantRepository.class);
        when(tenantRepo.findById("apotek_susp")).thenReturn(Optional.of(suspendedTenant));

        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(jwtService, uds, tenantRepo);

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/sales");
        request.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        assertEquals(403, response.getStatus());
        assertTrue(response.getContentAsString().contains("TENANT_SUSPENDED"));
        verify(chain, never()).doFilter(any(), any());
    }

    @Test
    void jwtFilterAllowsActiveTenant() throws Exception {
        JwtService jwtService = new JwtService(new MockEnvironment());
        ReflectionTestUtils.setField(jwtService, "secretKey", "");
        ReflectionTestUtils.setField(jwtService, "jwtExpiration", 86400000L);
        jwtService.initSigningKey();

        User user = User.builder()
                .username("owner_ok")
                .tenantId("apotek_ok")
                .role(Role.OWNER)
                .password("encoded")
                .email("ok@example.com")
                .build();
        String token = jwtService.generateToken(user);

        UserDetailsService uds = mock(UserDetailsService.class);
        when(uds.loadUserByUsername("owner_ok")).thenReturn(user);

        Tenant activeTenant = Tenant.builder()
                .id("apotek_ok")
                .name("Apotek OK")
                .active(true)
                .billingStatus("ACTIVE")
                .expiredAt(LocalDateTime.now().plusDays(30))
                .build();

        TenantRepository tenantRepo = mock(TenantRepository.class);
        when(tenantRepo.findById("apotek_ok")).thenReturn(Optional.of(activeTenant));

        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(jwtService, uds, tenantRepo);

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/products");
        request.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        assertEquals(200, response.getStatus());
        verify(chain, times(1)).doFilter(request, response);
    }
}
