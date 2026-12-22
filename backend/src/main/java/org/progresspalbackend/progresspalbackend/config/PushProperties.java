package org.progresspalbackend.progresspalbackend.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Web Push (VAPID) settings. Push is disabled unless both keys are set. */
@ConfigurationProperties(prefix = "app.push")
public record PushProperties(String vapidPublicKey, String vapidPrivateKey, String subject,
                             List<String> allowedHosts) {

    /** The push services of Chrome, Firefox, Safari and Edge. */
    private static final List<String> BROWSER_PUSH_HOSTS = List.of(
            "fcm.googleapis.com", "*.push.services.mozilla.com", "*.push.apple.com", "*.notify.windows.com");

    public PushProperties {
        allowedHosts = allowedHosts == null || allowedHosts.isEmpty() ? BROWSER_PUSH_HOSTS : List.copyOf(allowedHosts);
    }

    public boolean enabled() {
        return vapidPublicKey != null && !vapidPublicKey.isBlank()
                && vapidPrivateKey != null && !vapidPrivateKey.isBlank();
    }
}
