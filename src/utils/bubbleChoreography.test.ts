import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCROLL_STAGE_COPY,
  createBubbleSeeds,
  evaluateBubbleState,
  evaluateCameraState,
  evaluateCopyItemState,
  evaluateSceneMetrics,
  generateFibonacciSpherePoints,
} from './bubbleChoreography';

test('generateFibonacciSpherePoints returns unit-radius balanced points', () => {
  const pts = generateFibonacciSpherePoints(60, 2.0);
  assert.equal(pts.length, 60);
  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  for (const pt of pts) {
    const r = Math.hypot(pt.x, pt.y, pt.z);
    assert.ok(Math.abs(r - 2.0) < 1e-6, `Expected radius 2.0, got ${r}`);
    sumX += pt.x;
    sumY += pt.y;
    sumZ += pt.z;
  }
  assert.ok(Math.abs(sumX / 60) < 0.15);
  assert.ok(Math.abs(sumY / 60) < 0.15);
  assert.ok(Math.abs(sumZ / 60) < 0.15);
});

test('createBubbleSeeds is deterministic and assigns varied tiers', () => {
  const a = createBubbleSeeds(72);
  const b = createBubbleSeeds(72);
  assert.deepEqual(a, b);
  const tiers = new Set(a.map((s) => s.tier));
  assert.ok(tiers.has('hero'));
  assert.ok(tiers.has('medium'));
  assert.ok(tiers.has('small'));
  assert.ok(tiers.has('tiny'));
});

test('evaluateBubbleState assembles inward, disassembles outward, and reverses identically', () => {
  const seeds = createBubbleSeeds(48);
  const hero = seeds[0];

  const scattered = evaluateBubbleState(hero, 0.0);
  const assembled = evaluateBubbleState(hero, 0.44);
  const dispersed = evaluateBubbleState(hero, 0.99);

  const distScattered = Math.hypot(scattered.x, scattered.y, scattered.z);
  const distAssembled = Math.hypot(assembled.x, assembled.y, assembled.z);
  const distDispersed = Math.hypot(dispersed.x, dispersed.y, dispersed.z);

  assert.ok(distAssembled < distScattered, 'Bubbles must gather inward during assembly');
  assert.ok(distDispersed > distAssembled, 'Bubbles must disperse outward during disassembly');
  assert.ok(dispersed.opacity < assembled.opacity, 'Bubbles must fade during disassembly');

  // Strict reversibility: querying 0.44 again after 0.99 yields identical transform
  const reassembled = evaluateBubbleState(hero, 0.44);
  assert.deepEqual(reassembled, assembled);
});

test('evaluateCameraState and evaluateSceneMetrics produce finite, ordered values', () => {
  const cam0 = evaluateCameraState(0.0);
  const camFocus = evaluateCameraState(0.62);
  const camExit = evaluateCameraState(1.0);
  assert.ok(camFocus.z < cam0.z, 'Camera moves closer for invoice focus');
  assert.ok(camExit.z > camFocus.z, 'Camera pulls back during disassembly');

  const m0 = evaluateSceneMetrics(0.0);
  const mConnect = evaluateSceneMetrics(0.35);
  const mInvoice = evaluateSceneMetrics(0.61);
  const mPaid = evaluateSceneMetrics(0.74);
  const mEnd = evaluateSceneMetrics(1.0);

  assert.equal(m0.invoiceOpacity, 0);
  assert.ok(mConnect.connectionOpacity > 0.5);
  assert.ok(mInvoice.invoiceOpacity > 0.9);
  assert.ok(mPaid.paymentConfirmProgress > 0.9);
  assert.equal(mEnd.invoiceOpacity, 0);
});

test('scroll copy starts crisp at 0% and transitions smoothly across all 6 required lines', () => {
  assert.equal(SCROLL_STAGE_COPY.length, 6);
  const first = evaluateCopyItemState(SCROLL_STAGE_COPY[0], 0.0);
  assert.equal(first.opacity, 1);
  assert.equal(first.blurPx, 0);

  const invoiceLine = evaluateCopyItemState(SCROLL_STAGE_COPY[3], 0.60);
  assert.ok(invoiceLine.opacity > 0.85);
  assert.equal(SCROLL_STAGE_COPY[3].headline, 'Create. Track. Get Paid.');

  const exitLine = evaluateCopyItemState(SCROLL_STAGE_COPY[5], 0.90);
  assert.ok(exitLine.opacity > 0.9);
});
