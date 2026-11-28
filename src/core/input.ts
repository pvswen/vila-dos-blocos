/**
 * Unified input state for world movement (WASD, Arrows, Space)
 * with focus-loss cleanup and accidental repeat protection.
 */
export class WorldInputManager {
  private held = new Set<string>();
  private justPressed = new Set<string>();
  private enabled = true;

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.enabled) return;
    // Ignore when typing into an input field
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const code = e.code;
    if (!e.repeat && !this.held.has(code)) {
      this.justPressed.add(code);
    }
    this.held.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.held.delete(e.code);
  };

  private clearAll = () => {
    this.held.clear();
    this.justPressed.clear();
  };

  attach(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearAll);
    document.addEventListener('visibilitychange', this.clearAll);
  }

  detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearAll);
    document.removeEventListener('visibilitychange', this.clearAll);
    this.clearAll();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.clearAll();
  }

  isHeld(code: string): boolean {
    return this.held.has(code);
  }

  consumeJustPressed(code: string): boolean {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  getMovementAxes(): { x: number; z: number } {
    let x = 0;
    let z = 0;
    if (this.held.has('KeyA') || this.held.has('ArrowLeft')) x -= 1;
    if (this.held.has('KeyD') || this.held.has('ArrowRight')) x += 1;
    if (this.held.has('KeyW') || this.held.has('ArrowUp')) z -= 1;
    if (this.held.has('KeyS') || this.held.has('ArrowDown')) z += 1;
    return { x, z };
  }

  clearEdges(): void {
    this.justPressed.clear();
  }
}
