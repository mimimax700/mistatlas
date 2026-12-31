import { createGame } from './game.js';
import { createScene as createFeedScene } from './scenes/feed.js';
import { createScene as createDetailScene } from './scenes/detail.js';

const canvas = document.getElementById('main-canvas') || document.querySelector('canvas');
const hasDy = typeof dy !== 'undefined' && dy && typeof dy.deferFeedReady === 'function';
const ready = hasDy ? dy.deferFeedReady() : null;
if (hasDy && typeof dy.setPreferredFramesPerSecond === 'function') dy.setPreferredFramesPerSecond(60);

const game = createGame(canvas, {
  mode: hasDy ? 'feed' : 'detail',
  onEnterDetail: () => { if (hasDy && typeof dy.enterDetail === 'function') dy.enterDetail(); },
});
const feedScene = createFeedScene(game);
const detailScene = createDetailScene(game);
let current = hasDy ? 'feed' : 'detail';
let readySent = false;

function applyScene(name) {
  if (name !== 'feed' && name !== 'detail') return;
  current = name;
  if (name === 'feed') feedScene.mount(); else detailScene.mount();
  game.renderOnce();
  if (ready && !readySent) { readySent = true; ready(); }
}

if (hasDy && typeof dy.onLifecycleChange === 'function') {
  dy.onLifecycleChange((info) => {
    const sceneName = info && (info.scene || info.name || info.type);
    if (sceneName === 'feed' || sceneName === 'detail') applyScene(sceneName);
    else if (!readySent) applyScene('feed');
  });
  // 兜底：若生命周期没同步回调，首屏也要就绪
  setTimeout(() => { if (!readySent) applyScene(current); }, 600);
} else {
  applyScene('detail');
}
