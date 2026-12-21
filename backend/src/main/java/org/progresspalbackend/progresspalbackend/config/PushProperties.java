package org.progresspalbackend.progresspalbackend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Web Push (VAPID) settings. Push is disabled unless both keys are set. */
@ConfigurationProperties(prefix = "app.push")
public record PushProperties(String vapidPublicKey, String vapidPrivateKey, String subject) {

    public boolean enabled() {
        return vapidPublicKey != null && !vapidPublicKey.isBlank()
                && vapidPrivateKey != null && !vapidPrivateKey.isBlank();
    }
}
