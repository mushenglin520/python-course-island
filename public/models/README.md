# GLB／glTF 模型替換

MVP 以 Three.js 幾何物件建模。要改用 Blender 匯出的模型：

1. 將 `src/world/models.js` 的 `ENABLE_GLB` 改為 `true`。
2. 依編號放入模型檔：
   - `buildings/01.glb` … `buildings/12.glb`：大樓（原點在建築底部中心，正面朝 +Z，佔地約 11 × 10）
   - `avatars/avatar.glb`：角色（動畫片段命名 Idle、Walk、Run、Jump、Cheer，由 AnimationMixer 播放）
   - `islands/`、`bridges/`：保留給島嶼與橋樑模型
3. 找不到檔案時會自動退回幾何模型，不影響執行。

碰撞範圍由 `src/world/buildings.js` 的 `world.addBox(...)` 決定，替換模型後若尺寸不同請一併調整。
