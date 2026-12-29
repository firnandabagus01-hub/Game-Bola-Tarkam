export type CompetitiveMatchOutcome = 'team-a-win' | 'draw' | 'team-b-win';
export interface CompetitiveRatingChange { teamA: number; teamB: number; expectedA: number; expectedB: number; }
const MIN_RATING = 100;
const MAX_RATING = 3000;
/** Calculate a zero-sum Elo update for a completed, trusted match. */
export function calculateCompetitiveRatingChange(ratingA:number,ratingB:number,outcome:CompetitiveMatchOutcome,kFactor=32):CompetitiveRatingChange {
 if(!Number.isInteger(ratingA)||!Number.isInteger(ratingB)||ratingA<MIN_RATING||ratingA>MAX_RATING||ratingB<MIN_RATING||ratingB>MAX_RATING) throw new RangeError('Competitive ratings must be whole numbers from 100 to 3000.');
 if(!['team-a-win','draw','team-b-win'].includes(outcome)) throw new TypeError('Unsupported competitive match outcome.');
 if(!Number.isFinite(kFactor)||kFactor<8||kFactor>64) throw new RangeError('K-factor must be between 8 and 64.');
 const expectedA=1/(1+10**((ratingB-ratingA)/400)), expectedB=1-expectedA;
 const actualA=outcome==='team-a-win'?1:outcome==='draw'?0.5:0;
 const rawChangeA=Math.round(kFactor*(actualA-expectedA));
 // Intersect both players' legal rating intervals; this preserves zero-sum updates and bounds.
 const minChangeA=Math.max(MIN_RATING-ratingA,ratingB-MAX_RATING);
 const maxChangeA=Math.min(MAX_RATING-ratingA,ratingB-MIN_RATING);
 const changeA=Math.min(maxChangeA,Math.max(minChangeA,rawChangeA));
 const normalized=changeA===0?0:changeA;
 return {teamA:normalized,teamB:normalized===0?0:-normalized,expectedA,expectedB};
}
