package dev.relayboard.config;

import dev.relayboard.domain.*;
import dev.relayboard.repository.*;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import java.util.UUID;

@Configuration
@Profile("demo")
public class DemoDataConfig {
    public static final UUID DEMO_WORKSPACE = UUID.fromString("11111111-1111-1111-1111-111111111111");
    public static final UUID PRIVATE_WORKSPACE = UUID.fromString("22222222-2222-2222-2222-222222222222");

    @Bean
    ApplicationRunner seed(WorkspaceRepository workspaces, WorkspaceMembershipRepository memberships,
                           TaskRepository tasks, JdbcTemplate jdbc) {
        return args -> {
            if (workspaces.existsById(DEMO_WORKSPACE)) return;
            workspaces.save(new Workspace(DEMO_WORKSPACE, "RelayBoard Demo"));
            workspaces.save(new Workspace(PRIVATE_WORKSPACE, "Mallory Private"));
            memberships.save(new WorkspaceMembership("alice", DEMO_WORKSPACE, WorkspaceRole.OWNER));
            memberships.save(new WorkspaceMembership("bob", DEMO_WORKSPACE, WorkspaceRole.MEMBER));
            memberships.save(new WorkspaceMembership("mallory", PRIVATE_WORKSPACE, WorkspaceRole.OWNER));
            long sequence = jdbc.queryForObject("update sync_counter set value = value + 1 where id = 1 returning value", Long.class);
            tasks.save(new Task(UUID.fromString("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"), DEMO_WORKSPACE,
                "Finish RelayBoard demo", "Take one client offline and create a version conflict.", TaskStatus.IN_PROGRESS, sequence));
        };
    }
}
