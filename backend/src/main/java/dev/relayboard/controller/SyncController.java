package dev.relayboard.controller;

import dev.relayboard.dto.*;
import dev.relayboard.sync.SyncService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequestMapping("/api/sync")
public class SyncController {
    private final SyncService sync;
    public SyncController(SyncService sync) { this.sync = sync; }

    @PostMapping("/push")
    public PushResponse push(Authentication authentication, @Valid @RequestBody PushRequest request) {
        return sync.push(authentication.getName(), request);
    }

    @GetMapping("/pull")
    public PullResponse pull(Authentication authentication,
                             @RequestParam UUID workspaceId,
                             @RequestParam(defaultValue = "0") long sinceToken) {
        return sync.pull(authentication.getName(), workspaceId, sinceToken);
    }
}

