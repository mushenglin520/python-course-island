// GLB／glTF 模型替換介面。
// 預設關閉（MVP 使用幾何物件），將 ENABLE_GLB 設為 true 並把模型放在
// public/models/{buildings,avatars,islands,bridges}/ 即可逐步替換。
// 角色模型若含 Idle／Walk／Run／Jump／Cheer 動畫片段，會由 AnimationMixer 播放。
export const ENABLE_GLB = false;

let loaderPromise = null;
function getLoader() {
  if (!loaderPromise) {
    loaderPromise = import('three/addons/loaders/GLTFLoader.js').then((m) => new m.GLTFLoader());
  }
  return loaderPromise;
}

export async function tryLoadGLB(path) {
  if (!ENABLE_GLB) return null;
  try {
    const loader = await getLoader();
    const gltf = await loader.loadAsync(path);
    gltf.scene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    gltf.scene.userData.animations = gltf.animations;
    return gltf.scene;
  } catch {
    return null;
  }
}

// 角色 GLB：回傳 { root, mixer, play(name) }；找不到檔案時回傳 null，改用幾何角色
export async function tryLoadAvatarGLB(path) {
  const scene = await tryLoadGLB(path);
  if (!scene) return null;
  const THREE = await import('three');
  const mixer = new THREE.AnimationMixer(scene);
  const clips = scene.userData.animations || [];
  const actions = Object.fromEntries(clips.map((c) => [c.name.toLowerCase(), mixer.clipAction(c)]));
  let current = null;
  return {
    root: scene,
    mixer,
    play(name) {
      const next = actions[name];
      if (!next || next === current) return;
      next.reset().fadeIn(0.2).play();
      if (current) current.fadeOut(0.2);
      current = next;
    },
  };
}
