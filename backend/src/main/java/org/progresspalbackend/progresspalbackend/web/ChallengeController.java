package org.progresspalbackend.progresspalbackend.web;

import org.progresspalbackend.progresspalbackend.config.CurrentUser;
import org.progresspalbackend.progresspalbackend.dto.challenge.ChallengeCreateDto;
import org.progresspalbackend.progresspalbackend.dto.challenge.ChallengeDto;
import org.progresspalbackend.progresspalbackend.service.ChallengeService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/me/challenges")
public class ChallengeController {

    private final ChallengeService service;
    private final CurrentUser currentUser;

    public ChallengeController(ChallengeService service, CurrentUser currentUser) {
        this.service = service;
        this.currentUser = currentUser;
    }

    @GetMapping
    List<ChallengeDto> list(Authentication authentication) {
        return service.listMine(currentUser.id(authentication));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    ChallengeDto create(Authentication authentication,
                        @RequestBody ChallengeCreateDto dto,
                        @RequestParam(required = false) String zone) {
        return service.create(currentUser.id(authentication), dto, zone);
    }

    @GetMapping("/{id}")
    ChallengeDto get(Authentication authentication, @PathVariable UUID id) {
        return service.get(currentUser.id(authentication), id);
    }

    @PostMapping("/{id}/accept")
    ChallengeDto accept(Authentication authentication, @PathVariable UUID id) {
        return service.respond(currentUser.id(authentication), id, true);
    }

    @PostMapping("/{id}/decline")
    ChallengeDto decline(Authentication authentication, @PathVariable UUID id) {
        return service.respond(currentUser.id(authentication), id, false);
    }
}
