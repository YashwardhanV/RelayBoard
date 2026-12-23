package dev.relayboard.security;

import dev.relayboard.repository.WorkspaceMembershipRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import java.util.UUID;

@Component
public class WorkspaceAuthorizer {
    private final WorkspaceMembershipRepository memberships;
    public WorkspaceAuthorizer(WorkspaceMembershipRepository memberships) { this.memberships = memberships; }
    public void requireAccess(String username, UUID workspaceId) {
        if (!memberships.existsByUsernameAndWorkspaceId(username, workspaceId)) {
            throw new AccessDeniedException("No access to workspace " + workspaceId);
        }
    }
}

