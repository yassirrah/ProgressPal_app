/** Extra feed reactions shown next to the like button. Keys match the backend ReactionType. */
export const FEED_REACTIONS = [
  { type: 'FIRE', glyph: '\u{1F525}', label: 'Fire' },
  { type: 'CLAP', glyph: '\u{1F44F}', label: 'Clap' },
  { type: 'MUSCLE', glyph: '\u{1F4AA}', label: 'Strong' },
];

export const reactionStateFromItem = (item) => ({
  counts: item?.reactionCounts || {},
  mine: Array.isArray(item?.myReactions) ? item.myReactions : [],
});

export const reactionStateFromSummary = (summary) => ({
  counts: summary?.counts || {},
  mine: Array.isArray(summary?.mine) ? summary.mine : [],
});
