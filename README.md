# 雾岛图鉴：野境远征

原创怪兽收集冒险网页游戏。挑选伙伴，探索雾岛野境，收集贝壳，点亮神秘灯塔。

- 63 位伙伴，五行属性、个性天赋与专属招式
- 变异图鉴、无尽深渊 100 层、20 只专属 Boss
- 中英文界面切换，离线可玩，进度保存在本设备
- PWA，可添加到手机主屏幕

## 本地运行

在项目根目录启动任意静态服务器，例如：

```sh
python3 -m http.server 8000
```

然后打开 http://localhost:8000 。

## 结构

- `index.html` 游戏主体
- `audio-manager.js` 音效管理
- `partner-voice-lines.js` 伙伴战斗台词
- `manifest.webmanifest` / `sw.js` PWA 与离线缓存
- `TODO.md` 开发进度与待办
