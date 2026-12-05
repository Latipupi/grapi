package com.apotek.core.security;

import com.apotek.modules.auth.repository.TenantRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.hibernate.Session;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.repository.CrudRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

import java.lang.reflect.Method;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@Aspect
@Component
public class TenantFilterAspect {

    private static final Logger log = LoggerFactory.getLogger(TenantFilterAspect.class);

    private static final Map<Class<?>, Optional<Method>> GET_TENANT_METHOD_CACHE = new ConcurrentHashMap<>();
    private static final Map<Class<?>, Optional<Method>> SET_TENANT_METHOD_CACHE = new ConcurrentHashMap<>();
    private static final Map<Class<?>, Optional<Method>> GET_ID_METHOD_CACHE = new ConcurrentHashMap<>();

    @PersistenceContext
    private EntityManager entityManager;

    @Before("execution(* org.springframework.data.repository.Repository+.*(..))")
    public void enableTenantFilter() {
        String tenantId = TenantContext.getCurrentTenant();
        if (tenantId != null) {
            try {
                Session session = entityManager.unwrap(Session.class);
                if (session != null) {
                    session.enableFilter("tenantFilter").setParameter("tenantId", tenantId);
                }
            } catch (Exception e) {
                log.debug("Tenant filter could not be enabled on current EntityManager: {}", e.getMessage());
            }
        }
    }

    /**
     * Hibernate @Filter does NOT apply to EntityManager.find() (used by CrudRepository.findById).
     * This guard ensures no tenant can read an entity belonging to another tenant by guessing its ID (IDOR protection).
     */
    @Around("execution(* org.springframework.data.repository.CrudRepository+.findById(..))")
    public Object guardFindById(ProceedingJoinPoint pjp) throws Throwable {
        Object result = pjp.proceed();
        String currentTenant = TenantContext.getCurrentTenant();
        if (currentTenant == null || pjp.getThis() instanceof TenantRepository) {
            return result;
        }
        if (result instanceof Optional<?> optional && optional.isPresent()) {
            Object entity = optional.get();
            String entityTenant = extractTenantId(entity);
            if (entityTenant != null && !currentTenant.equals(entityTenant)) {
                log.warn("Blocked cross-tenant findById access: requester tenant='{}', target entity={} tenant='{}'",
                        currentTenant, entity.getClass().getSimpleName(), entityTenant);
                return Optional.empty();
            }
        }
        return result;
    }

    /**
     * Prevents leaking whether an ID exists in another tenant.
     */
    @Around("execution(* org.springframework.data.repository.CrudRepository+.existsById(..))")
    @SuppressWarnings("unchecked")
    public Object guardExistsById(ProceedingJoinPoint pjp) throws Throwable {
        String currentTenant = TenantContext.getCurrentTenant();
        if (currentTenant == null || pjp.getThis() instanceof TenantRepository) {
            return pjp.proceed();
        }
        Object[] args = pjp.getArgs();
        if (args.length == 1 && args[0] != null && pjp.getThis() instanceof CrudRepository<?, ?> repo) {
            Optional<?> found = ((CrudRepository<Object, Object>) repo).findById(args[0]);
            return found.isPresent();
        }
        return pjp.proceed();
    }

    /**
     * Prevents deleting an entity belonging to another tenant via deleteById(id).
     */
    @Around("execution(* org.springframework.data.repository.CrudRepository+.deleteById(..))")
    @SuppressWarnings("unchecked")
    public Object guardDeleteById(ProceedingJoinPoint pjp) throws Throwable {
        String currentTenant = TenantContext.getCurrentTenant();
        if (currentTenant == null || pjp.getThis() instanceof TenantRepository) {
            return pjp.proceed();
        }
        Object[] args = pjp.getArgs();
        if (args.length == 1 && args[0] != null && pjp.getThis() instanceof CrudRepository<?, ?> repo) {
            Optional<?> found = ((CrudRepository<Object, Object>) repo).findById(args[0]);
            if (found.isEmpty()) {
                throw new AccessDeniedException("Data tidak ditemukan atau tidak termasuk dalam tenant Anda.");
            }
        }
        return pjp.proceed();
    }

    /**
     * Prevents mass-assignment of tenantId (e.g., sending {"tenantId": "SYSTEM"}) on save/saveAll,
     * and blocks saving or deleting entities belonging to another tenant.
     */
    @Around("execution(* org.springframework.data.repository.CrudRepository+.save(..)) || "
            + "execution(* org.springframework.data.repository.CrudRepository+.saveAll(..)) || "
            + "execution(* org.springframework.data.repository.CrudRepository+.delete(..))")
    public Object guardWriteOperations(ProceedingJoinPoint pjp) throws Throwable {
        String currentTenant = TenantContext.getCurrentTenant();
        if (currentTenant == null || pjp.getThis() instanceof TenantRepository) {
            return pjp.proceed();
        }
        String methodName = pjp.getSignature().getName();
        boolean isDelete = "delete".equals(methodName);
        Object[] args = pjp.getArgs();
        if (args.length == 1 && args[0] != null) {
            if (args[0] instanceof Iterable<?> iterable) {
                for (Object entity : iterable) {
                    enforceEntityTenantForWrite(entity, currentTenant, isDelete);
                }
            } else {
                enforceEntityTenantForWrite(args[0], currentTenant, isDelete);
            }
        }
        return pjp.proceed();
    }

    private void enforceEntityTenantForWrite(Object entity, String currentTenant, boolean isDelete) {
        if (entity == null) {
            return;
        }
        Optional<Method> getTenantMethod = getMethodCached(GET_TENANT_METHOD_CACHE, entity.getClass(), "getTenantId");
        if (getTenantMethod.isEmpty()) {
            return;
        }
        String entityTenant = extractTenantId(entity);
        Object entityId = extractId(entity);

        if (isDelete) {
            if (entityTenant != null && !currentTenant.equals(entityTenant)) {
                log.warn("Blocked cross-tenant delete: requester tenant='{}', entity={} tenant='{}'",
                        currentTenant, entity.getClass().getSimpleName(), entityTenant);
                throw new AccessDeniedException("Akses ditolak: tidak dapat menghapus data tenant lain.");
            }
            return;
        }

        if (entityId == null) {
            // New entity: always bind to current tenant regardless of client payload
            setTenantId(entity, currentTenant);
        } else if (entityTenant == null) {
            setTenantId(entity, currentTenant);
        } else if (!currentTenant.equals(entityTenant)) {
            log.warn("Blocked cross-tenant update: requester tenant='{}', entity={} tenant='{}'",
                    currentTenant, entity.getClass().getSimpleName(), entityTenant);
            throw new AccessDeniedException("Akses ditolak: tidak dapat mengubah data tenant lain.");
        }
    }

    static String extractTenantId(Object entity) {
        Optional<Method> method = getMethodCached(GET_TENANT_METHOD_CACHE, entity.getClass(), "getTenantId");
        if (method.isEmpty()) {
            return null;
        }
        try {
            Object val = method.get().invoke(entity);
            return val instanceof String s ? s : null;
        } catch (Exception e) {
            return null;
        }
    }

    private static void setTenantId(Object entity, String tenantId) {
        Optional<Method> method = getMethodCached(SET_TENANT_METHOD_CACHE, entity.getClass(), "setTenantId", String.class);
        if (method.isPresent()) {
            try {
                method.get().invoke(entity, tenantId);
            } catch (Exception ignored) {
            }
        }
    }

    private static Object extractId(Object entity) {
        Optional<Method> method = getMethodCached(GET_ID_METHOD_CACHE, entity.getClass(), "getId");
        if (method.isEmpty()) {
            return null;
        }
        try {
            return method.get().invoke(entity);
        } catch (Exception e) {
            return null;
        }
    }

    private static Optional<Method> getMethodCached(
            Map<Class<?>, Optional<Method>> cache,
            Class<?> clazz,
            String name,
            Class<?>... paramTypes
    ) {
        return cache.computeIfAbsent(clazz, c -> {
            try {
                return Optional.of(c.getMethod(name, paramTypes));
            } catch (NoSuchMethodException e) {
                return Optional.empty();
            }
        });
    }
}
