/** Fullscreen the whole game UI so weapon and menu controls remain available. */
export class FullscreenControl {
  private readonly button: HTMLButtonElement;
  private readonly change: () => void;
  private readonly click: () => void;

  constructor(private readonly root: HTMLElement, private readonly status: HTMLElement) {
    this.button = root.querySelector<HTMLButtonElement>('#fullscreen')!;
    this.change = () => {
      this.button.textContent = document.fullscreenElement ? 'Exit Fullscreen' : 'Fullscreen';
      this.button.setAttribute('aria-pressed', String(!!document.fullscreenElement));
    };
    this.click = () => { void this.toggle(); };
    this.button.disabled = !document.fullscreenEnabled || !root.requestFullscreen;
    if (this.button.disabled) this.button.textContent = 'Fullscreen unavailable';
    this.button.addEventListener('click', this.click);
    document.addEventListener('fullscreenchange', this.change);
    this.change();
    if (this.button.disabled) this.button.textContent = 'Fullscreen unavailable';
  }

  private async toggle() {
    this.status.textContent = '';
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await this.root.requestFullscreen();
    } catch {
      this.status.textContent = 'Fullscreen could not start. You can keep playing in this window.';
    }
  }

  destroy() {
    this.button.removeEventListener('click', this.click);
    document.removeEventListener('fullscreenchange', this.change);
  }
}
