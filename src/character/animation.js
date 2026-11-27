// 程序化角色動畫：待機、行走、跑步、跳躍、歡呼、揮手。
// 若改用 GLB 角色，可由 models.js 的 AnimationMixer 播放同名動畫片段取代本模組。
const lerp = (a, b, t) => a + (b - a) * t;

export function animateAvatar(av, state, dt) {
  const a = av.anim;
  a.t += dt;
  const t = a.t;
  const k = Math.min(1, dt * 16);
  const target = { legL: 0, legR: 0, armLx: 0, armRx: 0, armLz: 0.08, armRz: -0.08, lean: 0, bob: 0, headY: 0 };

  switch (state) {
    case 'walk': {
      const s = Math.sin(t * 9);
      target.legL = s * 0.6;
      target.legR = -s * 0.6;
      target.armLx = -s * 0.5;
      target.armRx = s * 0.5;
      target.bob = Math.abs(Math.cos(t * 9)) * 0.05;
      target.lean = 0.05;
      break;
    }
    case 'run': {
      const s = Math.sin(t * 13);
      target.legL = s * 0.95;
      target.legR = -s * 0.95;
      target.armLx = -s * 0.9;
      target.armRx = s * 0.9;
      target.bob = Math.abs(Math.cos(t * 13)) * 0.1;
      target.lean = 0.2;
      break;
    }
    case 'jump':
      target.legL = -0.55;
      target.legR = 0.35;
      target.armLz = -0.9;
      target.armRz = 0.9;
      target.armLx = -0.3;
      target.armRx = -0.3;
      break;
    case 'cheer': {
      const w = Math.sin(t * 10) * 0.25;
      target.armLz = -2.6 + w;
      target.armRz = 2.6 - w;
      target.bob = Math.abs(Math.sin(t * 6)) * 0.18;
      target.headY = Math.sin(t * 5) * 0.2;
      break;
    }
    case 'wave':
      target.armRz = 2.5 + Math.sin(t * 8) * 0.35;
      target.headY = 0.15;
      target.bob = Math.sin(t * 2) * 0.01;
      break;
    default:
      target.bob = Math.sin(t * 2.2) * 0.015;
      target.armLz = 0.08 + Math.sin(t * 2.2) * 0.04;
      target.armRz = -0.08 - Math.sin(t * 2.2) * 0.04;
      target.headY = Math.sin(t * 0.7) * 0.15;
  }

  av.legL.rotation.x = lerp(av.legL.rotation.x, target.legL, k);
  av.legR.rotation.x = lerp(av.legR.rotation.x, target.legR, k);
  av.armL.rotation.x = lerp(av.armL.rotation.x, target.armLx, k);
  av.armR.rotation.x = lerp(av.armR.rotation.x, target.armRx, k);
  av.armL.rotation.z = lerp(av.armL.rotation.z, target.armLz, k);
  av.armR.rotation.z = lerp(av.armR.rotation.z, target.armRz, k);
  av.torso.rotation.x = lerp(av.torso.rotation.x, target.lean, k);
  av.head.rotation.y = lerp(av.head.rotation.y, target.headY, k * 0.5);
  av.body.position.y = lerp(av.body.position.y, target.bob, k);
}
