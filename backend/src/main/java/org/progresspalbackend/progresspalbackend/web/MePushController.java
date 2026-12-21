package org.progresspalbackend.progresspalbackend.web;

import org.progresspalbackend.progresspalbackend.config.CurrentUser;
import org.progresspalbackend.progresspalbackend.dto.push.PushConfigDto;
import org.progresspalbackend.progresspalbackend.dto.push.PushSubscriptionDto;
import org.progresspalbackend.progresspalbackend.dto.push.PushUnsubscribeDto;
import org.progresspalbackend.progresspalbackend.service.PushDeliveryService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/me/push")
public class MePushController {

    private final PushDeliveryService pushService;
    private final CurrentUser currentUser;

    public MePushController(PushDeliveryService pushService, CurrentUser currentUser) {
        this.pushService = pushService;
        this.currentUser = currentUser;
    }

    @GetMapping("/config")
    PushConfigDto config() {
        return pushService.config();
    }

    @PostMapping("/subscriptions")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void subscribe(Authentication authentication, @RequestBody PushSubscriptionDto dto) {
        pushService.subscribe(currentUser.id(authentication), dto);
    }

    @DeleteMapping("/subscriptions")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void unsubscribe(Authentication authentication, @RequestBody PushUnsubscribeDto dto) {
        pushService.unsubscribe(currentUser.id(authentication), dto.endpoint());
    }
}
