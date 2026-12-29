export interface TournamentResultLike {
  score: [number, number];
  penalties?: [number, number];
  teamNames: [string, string];
}

export interface TournamentFixture {
  teams: [string, string];
  replaceIndex: number | null;
  champion?: string;
}

/** Return the next unresolved knockout fixture in round order. */
export function nextTournamentFixture(
  clubs: string[],
  results: TournamentResultLike[],
): TournamentFixture | null {
  if (clubs.length < 2 || clubs.length % 2 !== 0) return null;

  let entrants = [...clubs];
  let offset = 0;

  while (entrants.length > 1) {
    const count = Math.floor(entrants.length / 2);
    const winners: string[] = [];

    for (let i = 0; i < count; i += 1) {
      const pair: [string, string] = [entrants[i * 2], entrants[i * 2 + 1]];
      const index = offset + i;
      const result = results[index];
      if (!result) return { teams: pair, replaceIndex: null };

      if (result.score[0] === result.score[1]) {
        if (result.penalties && result.penalties[0] !== result.penalties[1]) {
          winners.push(result.penalties[0] > result.penalties[1] ? result.teamNames[0] : result.teamNames[1]);
        } else {
          return { teams: pair, replaceIndex: index };
        }
      } else {
        winners.push(result.score[0] > result.score[1] ? result.teamNames[0] : result.teamNames[1]);
      }
    }
    offset += count;
    entrants = winners;
  }

  return { teams: [entrants[0], entrants[0]], replaceIndex: null, champion: entrants[0] };
}
