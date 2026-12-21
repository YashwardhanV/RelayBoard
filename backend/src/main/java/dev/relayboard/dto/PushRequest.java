package dev.relayboard.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public record PushRequest(
    @NotBlank @Size(max = 100) String clientId,
    @NotEmpty @Size(max = 100) List<@Valid MutationRequest> mutations
) {}

