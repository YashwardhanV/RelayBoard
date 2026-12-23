package dev.relayboard.repository;

import dev.relayboard.domain.Task;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface TaskRepository extends JpaRepository<Task, UUID> {
    List<Task> findByWorkspaceIdAndSyncSequenceGreaterThanOrderBySyncSequenceAsc(UUID workspaceId, long sequence, Pageable pageable);
}

