import { createGame } from './game.js';
import { createScene as createFeedScene } from './scenes/feed.js';

const canvas = document.getElementById('main-canvas') || document.querySelector('canvas');
const hasDy = typeof dy !== 'undefined' && dy && typeof dy.deferFeedReady === 'function';
const ready = hasDy ? dy.deferFeedReady() : null;
if (hasDy && typeof dy.setPreferredFramesPerSecond === 'function') dy.setPreferredFramesPerSecond(60);

const game = createGame(canvas, {
  mode: hasDy ? 'feed' : 'detail',
  onEnterDetail: () => { if (hasDy && typeof dy.enterDetail === 'function') dy.enterDetail(); },
});
const feedScene = createFeedScene(game);
let detailScene = null;
let detailPromise = null;
let current = hasDy ? 'feed' : 'detail';
let readySent = false;

function loadDetail() {
  if (!detailPromise) {
    detailPromise = import('./scenes/detail.js').then((mod) => {
      detailScene = mod.createScene(game);
      return detailScene;
    });
  }
  return detailPromise;
}

async function applyScene(name) {
  if (name !== 'feed' && name !== 'detail') return;
  current = name;
  if (name === 'feed') {
    feedScene.mount();
    loadDetail(); // 首屏后预加载详情分包
  } else {
    const scene = await loadDetail();
    if (current === 'detail') scene.mount();
  }
  game.renderOnce();
  if (ready && !readySent) { readySent = true; ready(); }
}

if (hasDy && typeof dy.onLifecycleChange === 'function') {
  dy.onLifecycleChange((info) => {
    const sceneName = (info && info.scene) || 'feed';
    if (sceneName === 'feed' || sceneName === 'detail') applyScene(sceneName);
    else if (!readySent) applyScene('feed');
  });
  setTimeout(() => { if (!readySent) applyScene(current); }, 600);
} else {
  applyScene('detail');
}
