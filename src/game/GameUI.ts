import type { ScoreEntry } from './SaveManager';

export function element<T extends HTMLElement>(id: string): T {
  const result = document.getElementById(id);
  if (!result) throw new Error(`Missing UI element: ${id}`);
  return result as T;
}

export type UIAction = 'play' | 'new' | 'confirm' | 'cancel' | 'pause' | 'resume' | 'menu'
  | 'next' | 'again' | 'scores' | 'settings' | 'back';
export interface MenuContent {
  title: string; tag: string; copy: string;
  actions: Array<{ label: string; action: UIAction }>;
  detail?: 'settings' | 'scores';
}

/** HTML menus keep every essential action large, labelled and mouse accessible. */
export class GameUI {
  private readonly onClick: (event: MouseEvent) => void;
  private readonly onPause: () => void;

  constructor(onAction: (action: UIAction) => void) {
    this.onClick = event => {
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-action]') : null;
      if (button && !button.disabled) onAction(button.dataset.action as UIAction);
    };
    this.onPause = () => onAction('pause');
    element('screen-actions').addEventListener('click', this.onClick);
    element('pause').addEventListener('click', this.onPause);
  }

  show(content: MenuContent) {
    element('panel-label').textContent = content.tag;
    element('panel-title').textContent = content.title;
    element('panel-copy').textContent = content.copy;
    element('settings-form').hidden = content.detail !== 'settings';
    element('score-list').hidden = content.detail !== 'scores';
    const actions = element('screen-actions');
    actions.replaceChildren();
    content.actions.forEach((action, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.action = action.action;
      button.textContent = action.label;
      if (index === 0) button.id = 'play';
      else button.className = 'secondary';
      actions.append(button);
    });
    element('overlay').hidden = false;
    element('overlay').querySelector('.panel')!.scrollTop = 0;
    element('pause').hidden = true;
    element('weapons').hidden = true;
    element('combat-info').hidden = true;
    element('boss').hidden = true;
    element('announcement').textContent = `${content.title} ${content.copy}`;
    actions.querySelector('button')?.focus({ preventScroll: true });
  }

  playing() {
    element('overlay').hidden = true;
    element('hud').hidden = false;
    element('pause').hidden = false;
    element('weapons').hidden = false;
    element('combat-info').hidden = false;
  }

  scores(entries: ScoreEntry[]) {
    const list = element('score-list');
    list.replaceChildren();
    for (const [index, score] of entries.entries()) {
      const item = document.createElement('li');
      item.textContent = `${index + 1}. ${score.score.toLocaleString()} points · ${score.waves}/5 waves · ${score.kills} kills${score.victory ? ' · Victory' : ''}`;
      list.append(item);
    }
  }

  destroy() {
    element('screen-actions').removeEventListener('click', this.onClick);
    element('pause').removeEventListener('click', this.onPause);
  }
}
