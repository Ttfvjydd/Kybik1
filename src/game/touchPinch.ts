export interface TouchPoint {
  x: number;
  y: number;
}

export interface PinchDownResult {
  enteredPinch: boolean;
  blockFaceDrag: boolean;
}

export interface PinchMoveResult {
  prevDistance: number;
  nextDistance: number;
}

export interface PinchUpResult {
  exitedPinch: boolean;
}

/**
 * Computes the next clamped camera orbit distance from a two-finger pinch change.
 * Fingers moving apart (nextPinchDistance > prevPinchDistance) zoom the camera in.
 */
export function computeZoomDistance(
  currentDistance: number,
  prevPinchDistance: number,
  nextPinchDistance: number,
  minDistance: number,
  maxDistance: number,
): number {
  if (prevPinchDistance < 4 || nextPinchDistance < 4) {
    return Math.max(minDistance, Math.min(maxDistance, currentDistance));
  }
  const factor = prevPinchDistance / nextPinchDistance;
  return Math.max(minDistance, Math.min(maxDistance, currentDistance * factor));
}

/**
 * Tracks active touch pointers so any 2+ finger gesture cancels/blocks face drags
 * and locks out single-finger face rotation until all fingers are lifted.
 */
export class TouchPinchTracker {
  private pointers = new Map<number, TouchPoint>();
  private pinching = false;
  private lastDistance: number | null = null;

  public get activeCount(): number {
    return this.pointers.size;
  }

  public get isPinching(): boolean {
    return this.pinching;
  }

  private measurePairDistance(): number | null {
    if (this.pointers.size < 2) return null;
    const it = this.pointers.values();
    const a = it.next().value;
    const b = it.next().value;
    if (!a || !b) return null;
    return Math.hypot(b.x - a.x, b.y - a.y);
  }

  public onPointerDown(pointerId: number, x: number, y: number): PinchDownResult {
    this.pointers.set(pointerId, { x, y });
    if (this.pointers.size >= 2) {
      const enteredPinch = !this.pinching;
      this.pinching = true;
      this.lastDistance = this.measurePairDistance();
      return { enteredPinch, blockFaceDrag: true };
    }
    return { enteredPinch: false, blockFaceDrag: this.pinching };
  }

  public onPointerMove(pointerId: number, x: number, y: number): PinchMoveResult | null {
    const existing = this.pointers.get(pointerId);
    if (!existing) return null;
    existing.x = x;
    existing.y = y;

    if (!this.pinching || this.pointers.size < 2) return null;
    const nextDistance = this.measurePairDistance();
    if (nextDistance === null) return null;

    if (this.lastDistance === null || this.lastDistance < 4 || nextDistance < 4) {
      this.lastDistance = nextDistance;
      return null;
    }

    const prevDistance = this.lastDistance;
    this.lastDistance = nextDistance;
    return { prevDistance, nextDistance };
  }

  public onPointerUp(pointerId: number): PinchUpResult {
    this.pointers.delete(pointerId);
    if (this.pointers.size < 2) {
      this.lastDistance = null;
    }
    if (this.pointers.size === 0 && this.pinching) {
      this.pinching = false;
      return { exitedPinch: true };
    }
    return { exitedPinch: false };
  }

  public reset(): void {
    this.pointers.clear();
    this.pinching = false;
    this.lastDistance = null;
  }
}
