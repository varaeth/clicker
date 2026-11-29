import type { ScoreEntry } from './SaveManager';
import { LEVELS } from './levels';
import type { LevelId } from './config';
import type { LifetimeStats } from './statistics';

export function element<T extends HTMLElement>(id: string): T {
  const result = document.getElementById(id);
  if (!result) throw new Error(`Missing UI element: ${id}`);
  return result as T;
}

export type UIAction = 'play' | 'new' | 'confirm' | 'cancel' | 'pause' | 'resume' | 'menu'
  | 'next' | 'again' | 'scores' | 'settings' | 'back' | 'survival' | 'choose' | 'stats' | 'travel' | `level-${LevelId}`;
export interface MenuContent {
  title: string; tag: string; copy: string;
  actions: Array<{ label: string; action: UIAction; title?: string; description?: string; disabled?: boolean }>;
  detail?: 'settings' | 'scores' | 'stats';
  layout?: 'modes' | 'levels';
}

/** HTML menus keep every essential action large, labelled and mouse accessible. */
export class GameUI {
  private readonly onClick: (event: MouseEvent) => void;
  private readonly onPause: () => void;
  private readonly onCategory: (event: MouseEvent) => void;

  constructor(onAction: (action: UIAction) => void) {
    this.onClick = event => {
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-action]') : null;
      if (button && !button.disabled) onAction(button.dataset.action as UIAction);
    };
    this.onPause = () => onAction('pause');
    this.onCategory = event => {
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-category]') : null;
      if (button) this.selectCategory(button.dataset.category === 'audio' ? 'audio' : 'gameplay');
    };
    element('overlay').addEventListener('click', this.onClick);
    element('pause').addEventListener('click', this.onPause);
    element('settings-categories').addEventListener('click', this.onCategory);
  }

  show(content: MenuContent, inRun: boolean) {
    element('panel-label').textContent = content.tag;
    element('panel-title').textContent = content.title;
    element('panel-copy').textContent = content.copy;
    element('settings-form').hidden = content.detail !== 'settings';
    if (content.detail === 'settings') this.selectCategory('gameplay');
    element('overlay').classList.toggle('settings-open', content.detail === 'settings');
    element('overlay').classList.toggle('mode-menu', !!content.layout);
    element('score-list').hidden = content.detail !== 'scores';
    element('lifetime-stats').hidden = content.detail !== 'stats';
    const actions = element('screen-actions');
    const choices = element('mode-choices');
    choices.replaceChildren();
    choices.hidden = !content.layout;
    choices.classList.toggle('level-choices', content.layout === 'levels');
    actions.replaceChildren();
    content.actions.forEach((action, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.action = action.action;
      button.disabled = !!action.disabled;
      button.setAttribute('aria-label', action.label);
      if (action.title) {
        button.className = 'mode-card';
        for (const [className, text] of [['mode-title', action.title], ['mode-description', action.description ?? ''], ['mode-go', action.label]]) {
          const span = document.createElement('span'); span.className = className; span.textContent = text; button.append(span);
        }
      } else button.textContent = action.label;
      if (index === 0) button.id = 'play';
      if (!action.title && (index > 0 || content.layout)) button.className = 'secondary';
      (action.title ? choices : actions).append(button);
    });
    element('overlay').hidden = false;
    element('overlay').querySelector('.panel')!.scrollTop = 0;
    element('pause').hidden = true;
    // Keep the weapon row in the layout throughout a run so centering the
    // arena does not jump when a wave break, pause or results overlay opens.
    element('weapons').hidden = !inRun;
    element('weapons').inert = true;
    element('combat-info').hidden = true;
    element('boss').hidden = true;
    element('announcement').textContent = `${content.title} ${content.copy}`;
    (choices.querySelector<HTMLButtonElement>('button:not(:disabled)') ?? actions.querySelector<HTMLButtonElement>('button'))?.focus({ preventScroll: true });
  }

  private selectCategory(category: 'gameplay' | 'audio') {
    element('settings-gameplay').hidden = category !== 'gameplay';
    element('settings-audio').hidden = category !== 'audio';
    element('settings-form').scrollTop = 0;
    for (const button of Array.from(element('settings-categories').querySelectorAll<HTMLButtonElement>('button'))) {
      button.setAttribute('aria-pressed', String(button.dataset.category === category));
    }
  }

  playing() {
    element('overlay').hidden = true;
    element('hud').hidden = false;
    element('pause').hidden = false;
    element('weapons').hidden = false;
    element('weapons').inert = false;
    element('combat-info').hidden = false;
  }

  scores(entries: ScoreEntry[]) {
    const list = element('score-list');
    list.replaceChildren();
    const ranks = { campaign: 0, survival: 0 };
    for (const score of entries) {
      const item = document.createElement('li');
      const rank = ++ranks[score.mode];
      const mode = score.mode === 'survival' ? 'Survival' : LEVELS[score.levelId].name;
      item.textContent = `${rank}. ${mode} · ${score.score.toLocaleString()} points · ${score.waves}${score.mode === 'survival' ? '' : '/5'} waves · ${score.kills} kills · ${score.difficulty}${score.victory ? ' · Victory' : ''}`;
      list.append(item);
    }
  }

  statistics(stats: LifetimeStats) {
    const list = element('lifetime-stats'); list.replaceChildren();
    const minutes = Math.floor(stats.playSeconds / 60);
    for (const [label, value] of [
      ['Enemies defeated', stats.kills.toLocaleString()], ['Waves cleared', stats.wavesCleared.toLocaleString()],
      ['Campaign victories', stats.campaignWins.toLocaleString()], ['Best survival wave', String(stats.bestSurvivalWave)],
      ['Shots fired', stats.shots.toLocaleString()], ['Accuracy', stats.shots ? `${Math.round(stats.hits / stats.shots * 100)}%` : '—'],
      ['Props destroyed', stats.propsDestroyed.toLocaleString()], ['Deaths', stats.deaths.toLocaleString()],
      ['Time played', `${Math.floor(minutes / 60)}h ${minutes % 60}m`],
    ]) {
      const term = document.createElement('dt'); term.textContent = label;
      const description = document.createElement('dd'); description.textContent = value; list.append(term, description);
    }
  }

  destroy() {
    element('overlay').removeEventListener('click', this.onClick);
    element('pause').removeEventListener('click', this.onPause);
    element('settings-categories').removeEventListener('click', this.onCategory);
  }
}
