package org.progresspalbackend.progresspalbackend.web;

import org.progresspalbackend.progresspalbackend.config.CurrentUser;
import org.progresspalbackend.progresspalbackend.dto.planned.PlannedSessionCreateDto;
import org.progresspalbackend.progresspalbackend.dto.planned.PlannedSessionDto;
import org.progresspalbackend.progresspalbackend.service.PlannedSessionService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/me/planned-sessions")
public class PlannedSessionController {

    private final PlannedSessionService service;
    private final CurrentUser currentUser;

    public PlannedSessionController(PlannedSessionService service, CurrentUser currentUser) {
        this.service = service;
        this.currentUser = currentUser;
    }

    @GetMapping
    List<PlannedSessionDto> list(Authentication authentication) {
        return service.listUpcoming(currentUser.id(authentication));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    PlannedSessionDto create(Authentication authentication, @RequestBody PlannedSessionCreateDto dto) {
        return service.create(currentUser.id(authentication), dto);
    }

    @PostMapping("/{id}/going")
    PlannedSessionDto going(Authentication authentication, @PathVariable UUID id) {
        return service.respond(currentUser.id(authentication), id, true);
    }

    @PostMapping("/{id}/decline")
    PlannedSessionDto decline(Authentication authentication, @PathVariable UUID id) {
        return service.respond(currentUser.id(authentication), id, false);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cancel(Authentication authentication, @PathVariable UUID id) {
        service.cancel(currentUser.id(authentication), id);
    }
}
