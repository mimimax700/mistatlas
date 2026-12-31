// 详情页场景：完整 6 个玩具，支持按住、拖动、摇晃等手势。
export async function prepareScene() {}
export function createScene(game) {
  return {
    mount() { game.setMode('detail'); },
    unmount() {},
  };
}
