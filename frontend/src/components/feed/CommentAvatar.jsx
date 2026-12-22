import PropTypes from 'prop-types';
import { useState } from 'react';
import { imageSrc } from '../../lib/imageSrc';
import { getInitial } from '../../lib/text';

/** The author's photo, falling back to their initial when there is none or it fails to load. */
const CommentAvatar = ({ comment, className = '' }) => {
  const [failedSrc, setFailedSrc] = useState('');
  const profileImage = comment?.authorProfileImage || comment?.profileImage || '';
  const avatarKey = String(profileImage || '');
  const showImage = Boolean(profileImage) && failedSrc !== avatarKey;
  const fullClassName = className
    ? `feed-comment-avatar ${className}`
    : 'feed-comment-avatar';
  const imageClassName = className
    ? `feed-comment-avatar-image ${className}`
    : 'feed-comment-avatar-image';

  if (showImage) {
    return (
      <img
        src={imageSrc(profileImage)}
        alt=""
        className={imageClassName}
        aria-hidden="true"
        onError={() => setFailedSrc(avatarKey)}
      />
    );
  }

  return (
    <span className={fullClassName} aria-hidden="true">
      {getInitial(comment?.authorUsername || comment?.username)}
    </span>
  );
};

CommentAvatar.propTypes = {
  comment: PropTypes.shape({
    authorProfileImage: PropTypes.string,
    profileImage: PropTypes.string,
    authorUsername: PropTypes.string,
    username: PropTypes.string,
  }),
  className: PropTypes.string,
};

export default CommentAvatar;
