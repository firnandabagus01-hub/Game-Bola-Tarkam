import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultCareerRoster, normalizeCareerRoster } from './careerRoster';

test('new career starts with six unique players and two defenders', () => {
  const roster = createDefaultCareerRoster();
  assert.equal(roster.length, 6);
  assert.equal(new Set(roster.map((player) => player.id)).size, 6);
  assert.equal(roster.filter((player) => player.role === 'Bek').length, 2);
});

test('legacy five-player career is upgraded without resetting progress', () => {
  const legacy = [
    { id: 'gk', name: 'Rizky', role: 'Kiper', rating: 81, appearances: 8 },
    { id: 'def', name: 'Bima', role: 'Bek', rating: 79, appearances: 7 },
    { id: 'mid', name: 'Doni', role: 'Gelandang', rating: 77, appearances: 6 },
    { id: 'wing', name: 'Fajar', role: 'Sayap', rating: 75, appearances: 5 },
    { id: 'str', name: 'Agus', role: 'Penyerang', rating: 83, appearances: 4 },
  ];
  const roster = normalizeCareerRoster(legacy);
  assert.equal(roster.length, 6);
  assert.equal(roster.find((player) => player.id === 'gk')?.rating, 81);
  assert.equal(roster.find((player) => player.id === 'gk')?.appearances, 8);
  assert.equal(roster.filter((player) => player.role === 'Bek').length, 2);
  assert.equal(roster.find((player) => player.id === 'def2')?.name, 'Rendi');
});

test('malformed and duplicate saved entries are ignored safely', () => {
  const roster = normalizeCareerRoster([
    { id: 'gk', name: 'Rizky', role: 'Kiper', rating: 70, appearances: 0 },
    { id: 'gk', name: 'Duplicate', role: 'Kiper', rating: 99, appearances: 9 },
    null,
    { id: 'broken', name: 'Broken', role: 'Bek', rating: Number.NaN, appearances: 0 },
  ]);
  assert.equal(roster.length, 6);
  assert.equal(new Set(roster.map((player) => player.id)).size, 6);
  assert.equal(roster[0].name, 'Rizky');
});
