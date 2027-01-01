import test from 'node:test';
import assert from 'node:assert/strict';
import { springStep, wheelGrade } from '../engine/suspension.js';

test('Each axle crosses the pavement edge independently on an uphill grade', () => {
  // Travel in the negative X direction. The pavement ends at X = 0.
  let samples = 0;
  const ground = x => {
    samples++;
    return {height: -0.04 * x, soft: x < 0};
  };
  const pose = {yaw: Math.PI / 2, z: 0, speed: 3, contact: {ground}};
  for (const [x, fraction] of [[1.1, 0], [1, 0.5], [-1, 0.5], [-1.1, 1]]) {
    pose.x = x;
    samples = 0;
    springStep(pose, 0.01);
    assert.equal(samples, 4);
    assert.equal(pose.soft, fraction);
    assert.ok(Math.abs(wheelGrade(pose) - 0.04) < 1e-10);
  }
  pose.yaw += Math.PI;
  springStep(pose, 0.01);
  assert.ok(Math.abs(wheelGrade(pose) + 0.04) < 1e-10);
});
