package dev.relayboard.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "workspaces")
public class Workspace {
    @Id private UUID id;
    @Column(nullable = false) private String name;
    @Column(nullable = false, updatable = false) private Instant createdAt;

    protected Workspace() {}
    public Workspace(UUID id, String name) { this.id = id; this.name = name; this.createdAt = Instant.now(); }
    public UUID getId() { return id; }
    public String getName() { return name; }
}

