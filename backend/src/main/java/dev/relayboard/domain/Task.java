package dev.relayboard.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "tasks", indexes = {
    @Index(name = "idx_tasks_workspace_sequence", columnList = "workspace_id,sync_sequence")
})
public class Task {
    @Id private UUID id;
    @Column(name = "workspace_id", nullable = false) private UUID workspaceId;
    @Column(nullable = false, length = 200) private String title;
    @Column(nullable = false, length = 4000) private String description;
    @Enumerated(EnumType.STRING) @Column(nullable = false) private TaskStatus status;
    @Version @Column(nullable = false) private long version;
    @Column(name = "sync_sequence", nullable = false) private long syncSequence;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
    @Column(name = "deleted_at") private Instant deletedAt;

    protected Task() {}
    public Task(UUID id, UUID workspaceId, String title, String description, TaskStatus status, long syncSequence) {
        this.id = id; this.workspaceId = workspaceId; this.title = title; this.description = description;
        this.status = status; this.syncSequence = syncSequence; this.createdAt = Instant.now(); this.updatedAt = this.createdAt;
    }
    public void update(String title, String description, TaskStatus status, long sequence) {
        this.title = title; this.description = description; this.status = status; this.updatedAt = Instant.now(); this.syncSequence = sequence;
    }
    public void resolveWithClient(String title, String description, TaskStatus status, long sequence) {
        update(title, description, status, sequence);
        this.deletedAt = null;
    }
    public void softDelete(long sequence) { this.deletedAt = Instant.now(); this.updatedAt = this.deletedAt; this.syncSequence = sequence; }
    public UUID getId() { return id; }
    public UUID getWorkspaceId() { return workspaceId; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public TaskStatus getStatus() { return status; }
    public long getVersion() { return version; }
    public long getSyncSequence() { return syncSequence; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public boolean isDeleted() { return deletedAt != null; }
}
