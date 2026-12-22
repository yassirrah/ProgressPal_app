package org.progresspalbackend.progresspalbackend.service;

import lombok.RequiredArgsConstructor;
import org.progresspalbackend.progresspalbackend.domain.User;
import org.progresspalbackend.progresspalbackend.domain.UserAvatar;
import org.progresspalbackend.progresspalbackend.repository.UserAvatarRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Base64;
import java.util.Objects;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class AvatarService {

    public static final String URL_PREFIX = "/api/avatars/";
    private static final int MAX_BYTES = 2 * 1024 * 1024;
    /** No SVG: it can carry scripts, and these images are served from the API's own origin. */
    private static final Pattern UPLOAD_HEADER = Pattern.compile("data:(image/(?:png|jpeg|gif|webp));base64,");

    private final UserAvatarRepository repo;

    /**
     * Turns the profile image a client sent into the value to keep on the user: uploaded data is stored
     * here and replaced by its URL, links to other sites are kept as they are.
     */
    @Transactional
    public String apply(User user, String requested) {
        String value = requested == null ? "" : requested.trim();
        if (value.isEmpty()) {
            repo.deleteByUserId(user.getId());
            return null;
        }
        if (Objects.equals(value, user.getProfileImage())) {
            return value;
        }
        if (value.startsWith("data:")) {
            return store(user.getId(), value);
        }
        if (value.startsWith("https://") || value.startsWith("http://")) {
            repo.deleteByUserId(user.getId());
            return value;
        }
        throw badRequest("profile photo must be an uploaded image or a web address");
    }

    @Transactional(readOnly = true)
    public UserAvatar find(UUID id) {
        return repo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Photo not found"));
    }

    private String store(UUID userId, String dataUrl) {
        Matcher header = UPLOAD_HEADER.matcher(dataUrl);
        if (!header.lookingAt()) {
            throw badRequest("profile photo must be a PNG, JPEG, GIF or WebP image");
        }
        byte[] data;
        try {
            data = Base64.getDecoder().decode(dataUrl.substring(header.end()));
        } catch (IllegalArgumentException ex) {
            throw badRequest("profile photo is not a valid image upload");
        }
        if (data.length == 0 || data.length > MAX_BYTES) {
            throw badRequest("profile photo must be 2 MB or smaller");
        }

        repo.deleteByUserId(userId);
        UserAvatar avatar = new UserAvatar();
        avatar.setUserId(userId);
        avatar.setContentType(header.group(1));
        avatar.setData(data);
        return URL_PREFIX + repo.save(avatar).getId();
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
