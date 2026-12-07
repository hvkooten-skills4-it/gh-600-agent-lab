import { test } from 'node:test';
import assert from 'node:assert/strict';
import { berekenVergoeding, vergoedeKilometers, parseBedrag, VergoedingFout } from '../src/vergoeding/bereken.js';

test('maaltijd onder het maximum wordt volledig vergoed', () => {
  const { uitTeKeren } = berekenVergoeding({ categorie: 'maaltijd', bedrag: 18.5 });
  assert.equal(uitTeKeren, 18.5);
});

test('nul kilometer geeft geen vergoeding', () => {
  assert.equal(vergoedeKilometers(0), 0);
});

test('negatieve kilometers geven geen vergoeding', () => {
  assert.equal(vergoedeKilometers(-1), 0);
});

for (const [kilometers, vergoed, uitTeKeren] of [
  [1, 1, 0.23],
  [10, 10, 2.30],
  [150, 150, 34.50],
  [151, 150, 34.50],
]) {
  test(`${kilometers} kilometer wordt correct vergoed`, () => {
    assert.deepEqual(berekenVergoeding({ categorie: 'kilometers', kilometers }), {
      uitTeKeren,
      opbouw: { categorie: 'kilometers', kilometers, vergoedeKilometers: vergoed, tarief: 0.23 },
    });
  });
}

test('ongeldige kilometerinvoer wordt geweigerd', () => {
  for (const kilometers of [undefined, null, -1, 0, 1.5, '10', NaN, Infinity]) {
    assert.throws(
      () => berekenVergoeding({ categorie: 'kilometers', kilometers }),
      { name: 'VergoedingFout', message: 'Kilometers moet een geheel getal van 1 of hoger zijn.' },
    );
  }
});

test('maximaal 150 kilometer per declaratie', () => {
  assert.equal(vergoedeKilometers(200), 150);
});

test('bedrag met een komma wordt goed gelezen', () => {
  assert.equal(parseBedrag('12,50'), 12.5);
});

test('euroteken en spaties worden genegeerd', () => {
  assert.equal(parseBedrag(' € 7,95'), 7.95);
});

test('maaltijd boven het maximum wordt afgetopt, ov niet', () => {
  const maaltijd = berekenVergoeding({ categorie: 'maaltijd', bedrag: 45 });
  assert.equal(maaltijd.uitTeKeren, 30);
  assert.equal(maaltijd.opbouw.afgetopt, true);
  assert.equal(berekenVergoeding({ categorie: 'ov', bedrag: 45 }).uitTeKeren, 45);
});

test('onbekende categorie wordt geweigerd', () => {
  assert.throws(() => berekenVergoeding({ categorie: 'cadeau', bedrag: 20 }), VergoedingFout);
});

test('bedrag van nul wordt geweigerd', () => {
  assert.throws(() => berekenVergoeding({ categorie: 'hotel', bedrag: '0,00' }), VergoedingFout);
});
