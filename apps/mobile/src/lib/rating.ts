// Ranking by rating that does not let one early 5-star review outrank
// hundreds of 4.9s: the average is pulled toward a neutral value until a
// barber has some reviews.

const NEUTRAL = 4.0;
const WEIGHT = 10;

export function ratingScore(average: number | undefined, count: number | undefined): number {
  if (!average) return 0;
  // Older records have no review count: the average is all there is.
  if (!count || count <= 0) return average;
  return (average * count + NEUTRAL * WEIGHT) / (count + WEIGHT);
}
