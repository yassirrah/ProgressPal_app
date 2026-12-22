package org.progresspalbackend.progresspalbackend.dto.push;

public record PushSubscriptionDto(String endpoint, Keys keys) {
    public record Keys(String p256dh, String auth) {
    }
}
