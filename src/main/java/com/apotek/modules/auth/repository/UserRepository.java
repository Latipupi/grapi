package com.apotek.modules.auth.repository;
import com.apotek.modules.auth.model.*;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByUsername(String username);
    Optional<User> findByEmail(String email);
    long countByTenantId(String tenantId);
    List<User> findByTenantIdAndRole(String tenantId, Role role);
}
