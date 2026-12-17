package org.progresspalbackend.progresspalbackend.web;

import lombok.RequiredArgsConstructor;
import org.progresspalbackend.progresspalbackend.config.CurrentUser;
import org.progresspalbackend.progresspalbackend.service.SessionCheerService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/sessions/{sessionId}/cheer")
@RequiredArgsConstructor
public class SessionCheerController {

    private final SessionCheerService sessionCheerService;
    private final CurrentUser currentUser;

    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cheer(Authentication authentication, @PathVariable UUID sessionId) {
        sessionCheerService.cheer(currentUser.id(authentication), sessionId);
    }
}
