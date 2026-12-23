package dev.relayboard.repository;
import dev.relayboard.domain.Workspace;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
public interface WorkspaceRepository extends JpaRepository<Workspace, UUID> {}

