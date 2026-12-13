export type VoteTotal = { votes: number }

export function getTopVoteGroups<T extends VoteTotal>(
  options: T[],
  places: number,
): { winners: Set<T>; ties: Set<T> } {
  const winners = new Set<T>()
  const ties = new Set<T>()
  if (!Number.isInteger(places) || places < 1) return { winners, ties }

  const ranked = [...options]
    .filter((option) => option.votes > 0)
    .sort((left, right) => right.votes - left.votes)
  let filledPlaces = 0
  for (let index = 0; index < ranked.length;) {
    let end = index + 1
    while (end < ranked.length && ranked[end]!.votes === ranked[index]!.votes) end++
    if (filledPlaces >= places) break
    const group = ranked.slice(index, end)
    for (const option of group) winners.add(option)
    if (group.length > 1) for (const option of group) ties.add(option)
    filledPlaces += group.length
    index = end
  }

  return { winners, ties }
}
