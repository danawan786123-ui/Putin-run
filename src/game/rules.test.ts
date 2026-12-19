import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_SPEED,
  BOSS_INTERVAL,
  checkObstacleOverlap,
  clampLane,
  computeSpeedLevel,
  computeTargetSpeed,
  getHeroMaxY,
  MAX_SPEED,
  shouldTriggerBoss,
} from './rules';
import { getRankForScore } from './types';
import { dateKeyToSeed, mulberry32 } from './storage';

test('clampLane keeps player strictly within lanes 0..2', () => {
  assert.equal(clampLane(0, -1), 0);
  assert.equal(clampLane(1, -1), 0);
  assert.equal(clampLane(1, 1), 2);
  assert.equal(clampLane(2, 1), 2);
});

test('speed level and target speed scale smoothly and cap at MAX_SPEED', () => {
  assert.equal(computeSpeedLevel(0), 1);
  assert.equal(computeSpeedLevel(499), 1);
  assert.equal(computeSpeedLevel(500), 2);
  assert.equal(computeSpeedLevel(1500), 4);
  assert.equal(computeTargetSpeed(1, false), BASE_SPEED);
  assert.ok(computeTargetSpeed(2, true) > computeTargetSpeed(2, false));
  assert.equal(computeTargetSpeed(99, true), MAX_SPEED);
});

test('sliding clears flying hockey puck while jumping clears judo mat', () => {
  const puckBox = { minY: 0.98, maxY: 2.35, halfX: 0.85, halfZ: 0.42 };
  const standingMaxY = getHeroMaxY(0, false);
  const slidingMaxY = getHeroMaxY(0, true);
  assert.equal(checkObstacleOverlap(0, 0, standingMaxY, 0.42, 0, 0, puckBox), true);
  assert.equal(checkObstacleOverlap(0, 0, slidingMaxY, 0.42, 0, 0, puckBox), false);

  const judoBox = { minY: 0, maxY: 0.92, halfX: 0.88, halfZ: 0.42 };
  assert.equal(checkObstacleOverlap(0, 0, standingMaxY, 0.42, 0, 0, judoBox), true);
  assert.equal(checkObstacleOverlap(0, 1.35, 1.35 + 1.9, 0.42, 0, 0, judoBox), false);
});

test('boss trigger activates once score crosses threshold and not while active', () => {
  assert.equal(shouldTriggerBoss(BOSS_INTERVAL - 1, BOSS_INTERVAL, false), false);
  assert.equal(shouldTriggerBoss(BOSS_INTERVAL, BOSS_INTERVAL, false), true);
  assert.equal(shouldTriggerBoss(BOSS_INTERVAL + 50, BOSS_INTERVAL, true), false);
});

test('daily RNG is deterministic per date key and rank tiers resolve monotonically', () => {
  const r1 = mulberry32(dateKeyToSeed('2026-12-19'));
  const r2 = mulberry32(dateKeyToSeed('2026-12-19'));
  assert.equal(r1(), r2());
  assert.equal(r1(), r2());
  assert.equal(getRankForScore(0).title, 'Snow Rookie');
  assert.equal(getRankForScore(5500).title, 'Ice Legend');
});
