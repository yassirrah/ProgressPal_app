-- Uploaded profile photos were stored as base64 text on the user row and repeated in every response
-- that mentioned the user. Store the bytes here and keep only a short URL on the user.
CREATE TABLE user_avatar (
    id           UUID PRIMARY KEY,
    user_id      UUID        NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
    content_type VARCHAR(20) NOT NULL,
    data         BYTEA       NOT NULL
);

-- Only well-formed images are moved: decode() would fail on anything else and stop the application.
-- Other values stay where they are and keep working as before.
INSERT INTO user_avatar (id, user_id, content_type, data)
SELECT gen_random_uuid(),
       id,
       substring(profile_image FROM '^data:(image/[a-z]+);base64,'),
       decode(split_part(profile_image, ',', 2), 'base64')
FROM users
WHERE profile_image ~ '^data:image/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$'
  AND length(split_part(profile_image, ',', 2)) % 4 = 0;

UPDATE users
SET profile_image = '/api/avatars/' || user_avatar.id
FROM user_avatar
WHERE user_avatar.user_id = users.id;
