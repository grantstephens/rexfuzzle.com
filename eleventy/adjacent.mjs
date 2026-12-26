// The posts published either side of one, from a list sorted oldest first.
export function adjacentPosts(oldestFirst, slug) {
  const index = oldestFirst.findIndex((post) => post.data.slug === slug);
  if (index === -1) return { older: null, newer: null };
  return { older: oldestFirst[index - 1] ?? null, newer: oldestFirst[index + 1] ?? null };
}
