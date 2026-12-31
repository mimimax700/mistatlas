// Feed 场景：只用点按（点花瓣），自绘入口按钮进详情。
export function createScene(game) {
  return {
    mount() { game.setMode('feed'); },
    unmount() {},
  };
}
