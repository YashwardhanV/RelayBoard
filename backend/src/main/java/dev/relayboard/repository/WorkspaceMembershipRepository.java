package dev.relayboard.repository;
import dev.relayboard.domain.WorkspaceMembership;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
public interface WorkspaceMembershipRepository extends JpaRepository<WorkspaceMembership, Long> {
    boolean existsByUsernameAndWorkspaceId(String username, UUID workspaceId);
}

