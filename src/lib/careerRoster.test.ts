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

test('six-player save missing a second defender is repaired without losing required roles', () => {
  const saved = [
    { id: 'gk', name: 'Keeper', role: 'Kiper', rating: 82, appearances: 9 },
    { id: 'def', name: 'Defender A', role: 'Bek', rating: 80, appearances: 8 },
    { id: 'mid', name: 'Midfielder', role: 'Gelandang', rating: 78, appearances: 7 },
    { id: 'wing', name: 'Winger', role: 'Sayap', rating: 77, appearances: 6 },
    { id: 'str', name: 'Striker', role: 'Penyerang', rating: 85, appearances: 5 },
    { id: 'mid2', name: 'Extra Midfielder', role: 'Gelandang', rating: 73, appearances: 4 },
  ];
  const roster = normalizeCareerRoster(saved);
  assert.equal(roster.length, 6);
  assert.equal(roster.filter((player) => player.role === 'Bek').length, 2);
  assert.equal(roster.find((player) => player.id === 'gk')?.appearances, 9);
  assert.equal(roster.find((player) => player.id === 'def2')?.name, 'Rendi');
  assert.equal(roster.some((player) => player.id === 'mid2'), false);
});
