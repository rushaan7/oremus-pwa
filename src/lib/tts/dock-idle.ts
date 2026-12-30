export const DOCK_AUTO_COLLAPSE_MS = 8000;

/**
 * Quiet inactivity timer for the expanded audio dock. Interaction resets it;
 * held pointers and keyboard focus navigation pause it until released/blurred.
 */
export class DockIdleTimer {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private paused = false;

  constructor(
    private readonly delay: number,
    private readonly onIdle: () => void,
  ) {}

  private clear() {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private arm() {
    this.clear();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.onIdle();
    }, this.delay);
  }

  reset() {
    this.clear();
    if (!this.paused) this.arm();
  }

  pause() {
    this.paused = true;
    this.clear();
  }

  resume() {
    if (!this.paused) {
      this.reset();
      return;
    }
    this.paused = false;
    this.arm();
  }

  cancel() {
    this.clear();
    this.paused = false;
  }
}
