package dev.relayboard.sync;

import com.fasterxml.jackson.databind.ObjectMapper;
import dev.relayboard.domain.*;
import dev.relayboard.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import java.time.Instant;
import java.util.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers(disabledWithoutDocker = true)
class SyncIntegrationTest {
    static final UUID WORKSPACE = UUID.fromString("11111111-1111-1111-1111-111111111111");
    static final UUID PRIVATE = UUID.fromString("22222222-2222-2222-2222-222222222222");
    static final UUID TASK = UUID.fromString("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");

    @Container static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");
    @DynamicPropertySource static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired TaskRepository tasks;
    @Autowired WorkspaceRepository workspaces;
    @Autowired WorkspaceMembershipRepository memberships;
    @Autowired JdbcTemplate jdbc;

    @BeforeEach void seed() {
        jdbc.update("delete from processed_mutations");
        tasks.deleteAll(); memberships.deleteAll(); workspaces.deleteAll();
        workspaces.save(new Workspace(WORKSPACE, "Demo")); workspaces.save(new Workspace(PRIVATE, "Private"));
        memberships.save(new WorkspaceMembership("alice", WORKSPACE, WorkspaceRole.OWNER));
        memberships.save(new WorkspaceMembership("bob", WORKSPACE, WorkspaceRole.MEMBER));
        memberships.save(new WorkspaceMembership("mallory", PRIVATE, WorkspaceRole.OWNER));
        tasks.saveAndFlush(new Task(TASK, WORKSPACE, "Original", "", TaskStatus.TODO, nextSequence()));
    }

    @Test void duplicateMutationIsAppliedOnceEvenAfterLostResponse() throws Exception {
        UUID entity = UUID.randomUUID(), mutation = UUID.randomUUID();
        String body = push("client-a", create(mutation, entity, "Created once"));
        mvc.perform(post("/api/sync/push").with(httpBasic("alice", "password")).contentType("application/json").content(body))
            .andExpect(status().isOk()).andExpect(jsonPath("$.results[0].status").value("APPLIED"));
        mvc.perform(post("/api/sync/push").with(httpBasic("alice", "password")).contentType("application/json").content(body))
            .andExpect(status().isOk()).andExpect(jsonPath("$.results[0].status").value("APPLIED"));
        org.assertj.core.api.Assertions.assertThat(tasks.findAll().stream().filter(t -> t.getId().equals(entity))).hasSize(1);
        org.assertj.core.api.Assertions.assertThat(tasks.findById(entity).orElseThrow().getVersion()).isZero();
    }

    @Test void staleUpdateReturnsConflictWithoutSilentOverwrite() throws Exception {
        mvc.perform(post("/api/sync/push").with(httpBasic("alice", "password")).contentType("application/json")
                .content(push("client-a", update(UUID.randomUUID(), TASK, 0, "Alice wins"))))
            .andExpect(status().isOk()).andExpect(jsonPath("$.results[0].status").value("APPLIED"));
        mvc.perform(post("/api/sync/push").with(httpBasic("bob", "password")).contentType("application/json")
                .content(push("client-b", update(UUID.randomUUID(), TASK, 0, "Stale Bob"))))
            .andExpect(status().isOk()).andExpect(jsonPath("$.results[0].status").value("CONFLICT"))
            .andExpect(jsonPath("$.results[0].conflict.type").value("UPDATE_UPDATE"));
        org.assertj.core.api.Assertions.assertThat(tasks.findById(TASK).orElseThrow().getTitle()).isEqualTo("Alice wins");
    }

    @Test void updateAgainstTombstoneIsClassified() throws Exception {
        mvc.perform(post("/api/sync/push").with(httpBasic("alice", "password")).contentType("application/json")
            .content(push("client-a", deleteMutation(UUID.randomUUID(), TASK, 0)))).andExpect(status().isOk());
        mvc.perform(post("/api/sync/push").with(httpBasic("bob", "password")).contentType("application/json")
                .content(push("client-b", update(UUID.randomUUID(), TASK, 0, "Offline edit"))))
            .andExpect(status().isOk()).andExpect(jsonPath("$.results[0].conflict.type").value("UPDATE_DELETE"));
    }

    @Test void tombstoneAppearsInIncrementalPull() throws Exception {
        mvc.perform(post("/api/sync/push").with(httpBasic("alice", "password")).contentType("application/json")
            .content(push("client-a", deleteMutation(UUID.randomUUID(), TASK, 0)))).andExpect(status().isOk());
        mvc.perform(get("/api/sync/pull").param("workspaceId", WORKSPACE.toString()).param("sinceToken", "0")
                .with(httpBasic("bob", "password")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.tasks[0].deletedAt").isNotEmpty());
    }

    @Test void unauthorizedWorkspaceSyncIsRejected() throws Exception {
        mvc.perform(get("/api/sync/pull").param("workspaceId", WORKSPACE.toString()).param("sinceToken", "0")
                .with(httpBasic("mallory", "password")))
            .andExpect(status().isForbidden());
    }

    private long nextSequence() { return Objects.requireNonNull(jdbc.queryForObject("update sync_counter set value = value + 1 where id = 1 returning value", Long.class)); }
    private String push(String clientId, Map<String, Object> mutation) throws Exception { return json.writeValueAsString(Map.of("clientId", clientId, "mutations", List.of(mutation))); }
    private Map<String, Object> create(UUID mutationId, UUID entityId, String title) { return mutation(mutationId, entityId, "CREATE", null, payload(title)); }
    private Map<String, Object> update(UUID mutationId, UUID entityId, long version, String title) { return mutation(mutationId, entityId, "UPDATE", version, payload(title)); }
    private Map<String, Object> deleteMutation(UUID mutationId, UUID entityId, long version) { return mutation(mutationId, entityId, "DELETE", version, null); }
    private Map<String, Object> payload(String title) { return Map.of("workspaceId", WORKSPACE.toString(), "title", title, "description", "", "status", "TODO"); }
    private Map<String, Object> mutation(UUID mutationId, UUID entityId, String operation, Long baseVersion, Map<String, Object> payload) {
        Map<String, Object> value = new LinkedHashMap<>();
        value.put("mutationId", mutationId); value.put("entityType", "TASK"); value.put("entityId", entityId);
        value.put("operation", operation); value.put("baseVersion", baseVersion); value.put("payload", payload); value.put("createdAt", Instant.now()); value.put("resolution", null);
        return value;
    }
}
