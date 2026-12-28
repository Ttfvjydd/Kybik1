import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLOSE_INSPECT_ZOOM_RATIO,
  classifyCloseDragGesture,
  computeZoomDistance,
  TouchPinchTracker,
} from './touchPinch';

test('single touch does not enter pinch mode or block face drag', () => {
  const tracker = new TouchPinchTracker();
  const res = tracker.onPointerDown(1, 100, 100);
  assert.deepEqual(res, { enteredPinch: false, blockFaceDrag: false });
  assert.equal(tracker.isPinching, false);
  assert.equal(tracker.onPointerMove(1, 130, 100), null);
  assert.deepEqual(tracker.onPointerUp(1), { exitedPinch: false });
  assert.equal(tracker.activeCount, 0);
});

test('second finger enters pinch mode, blocks face drags, and keeps lockout until all fingers lift', () => {
  const tracker = new TouchPinchTracker();
  assert.deepEqual(tracker.onPointerDown(1, 100, 200), { enteredPinch: false, blockFaceDrag: false });
  assert.deepEqual(tracker.onPointerDown(2, 200, 200), { enteredPinch: true, blockFaceDrag: true });
  assert.equal(tracker.isPinching, true);

  // Spread fingers apart from 100px to 150px
  const move1 = tracker.onPointerMove(2, 250, 200);
  assert.deepEqual(move1, { prevDistance: 100, nextDistance: 150 });

  // Lift finger 2 while finger 1 remains pressed: still locked in pinch mode
  assert.deepEqual(tracker.onPointerUp(2), { exitedPinch: false });
  assert.equal(tracker.isPinching, true);
  assert.equal(tracker.onPointerMove(1, 140, 210), null);

  // Re-adding finger 2 continues pinch smoothly without re-entering or allowing face drag
  assert.deepEqual(tracker.onPointerDown(3, 240, 210), { enteredPinch: false, blockFaceDrag: true });
  const move2 = tracker.onPointerMove(3, 290, 210);
  assert.deepEqual(move2, { prevDistance: 100, nextDistance: 150 });

  // Lift both fingers to unlock
  assert.deepEqual(tracker.onPointerUp(3), { exitedPinch: false });
  assert.deepEqual(tracker.onPointerUp(1), { exitedPinch: true });
  assert.equal(tracker.isPinching, false);
  assert.equal(tracker.activeCount, 0);
});

test('computeZoomDistance zooms in when fingers spread, zooms out when pinched, and clamps limits', () => {
  // Spreading fingers apart (100 -> 200) halves orbit distance (zoom in)
  assert.equal(computeZoomDistance(10, 100, 200, 4.2, 28), 5);
  // Pinching together (200 -> 100) doubles orbit distance (zoom out)
  assert.equal(computeZoomDistance(10, 200, 100, 4.2, 28), 20);
  // Clamping at min/max
  assert.equal(computeZoomDistance(5, 100, 400, 4.2, 28), 4.2);
  assert.equal(computeZoomDistance(20, 400, 100, 4.2, 28), 28);
  // Degenerate zero/tiny distance guard
  assert.equal(computeZoomDistance(10, 0, 100, 4.2, 28), 10);
  assert.equal(computeZoomDistance(10, 100, 2, 4.2, 28), 10);
});

test('classifyCloseDragGesture keeps slow drags in orbit and turns faces on fast swipes', () => {
  // Closer zoom threshold than legacy 0.72
  assert.ok(CLOSE_INSPECT_ZOOM_RATIO < 0.65 && CLOSE_INSPECT_ZOOM_RATIO > 0.4);

  // Within slop stays pending
  assert.equal(classifyCloseDragGesture(5, 4, 15, true), 'pending');
  assert.equal(classifyCloseDragGesture(4, 3, 20, false), 'pending');

  // Slow deliberate touch drag -> orbit for close inspection
  assert.equal(classifyCloseDragGesture(14, 0, 90, true), 'orbit');
  assert.equal(classifyCloseDragGesture(0, 16, 120, true), 'orbit');

  // Fast touch swipe flick -> turn face even up close
  assert.equal(classifyCloseDragGesture(16, 0, 25, true), 'face');
  assert.equal(classifyCloseDragGesture(0, 22, 32, true), 'face');

  // Mouse slow vs fast drag thresholds
  assert.equal(classifyCloseDragGesture(12, 0, 80, false), 'orbit');
  assert.equal(classifyCloseDragGesture(14, 0, 25, false), 'face');
});

