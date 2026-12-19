package dev.relayboard.domain;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "workspace_memberships", uniqueConstraints = @UniqueConstraint(name = "uk_membership_user_workspace", columnNames = {"username", "workspace_id"}))
public class WorkspaceMembership {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false) private String username;
    @Column(name = "workspace_id", nullable = false) private UUID workspaceId;
    @Enumerated(EnumType.STRING) @Column(nullable = false) private WorkspaceRole role;

    protected WorkspaceMembership() {}
    public WorkspaceMembership(String username, UUID workspaceId, WorkspaceRole role) {
        this.username = username; this.workspaceId = workspaceId; this.role = role;
    }
}

