import test from 'node:test';
import assert from 'node:assert/strict';
import { nextTournamentFixture } from './tournament';

const result = (a: string, b: string, score: [number, number], penalties?: [number, number]) => ({
  teamNames: [a, b] as [string, string], score, ...(penalties ? { penalties } : {}),
});

test('starts an eight-team bracket with the first quarter-final', () => {
  assert.deepEqual(nextTournamentFixture(['A','B','C','D','E','F','G','H'], []), { teams: ['A','B'], replaceIndex: null });
});
test('advances quarter-final winners into the first semi-final', () => {
  const results = [result('A','B',[2,0]), result('C','D',[1,0]), result('E','F',[0,1]), result('G','H',[3,1])];
  assert.deepEqual(nextTournamentFixture(['A','B','C','D','E','F','G','H'], results), { teams: ['A','C'], replaceIndex: null });
});
test('uses the penalty winner to advance a tied knockout match', () => {
  const results = [result('A','B',[1,1],[4,3]), result('C','D',[2,0])];
  assert.deepEqual(nextTournamentFixture(['A','B','C','D'], results), { teams: ['A','C'], replaceIndex: null });
});
test('replays a tied match in the same bracket slot if penalties are not decided', () => {
  assert.deepEqual(nextTournamentFixture(['A','B','C','D'], [result('A','B',[1,1],[3,3])]), { teams: ['A','B'], replaceIndex: 0 });
});
test('returns the champion after the final result', () => {
  const results = [result('A','B',[2,1]), result('C','D',[0,1]), result('A','D',[1,0])];
  assert.deepEqual(nextTournamentFixture(['A','B','C','D'], results), { teams: ['A','A'], replaceIndex: null, champion: 'A' });
});
test('rejects an invalid odd-sized bracket', () => {
  assert.equal(nextTournamentFixture(['A','B','C'], []), null);
});
