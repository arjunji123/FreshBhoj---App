// Plain-DOM port of the website's MascotViewport (widget mode), bundled into one HTML string
// by scripts/build-bhoju3d.mjs and loaded in a react-native-webview.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getDefaultSimParams, getQualityBudget, type SimParams } from './freshbhojBrand';
import { createMascotCreature, type MascotMood } from './mascotCreature';
import { createFastFurSystem } from './furSystem';

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage: (m: string) => void };
    bhoju?: { setMood: (m: MascotMood) => void; boop: () => void };
  }
}

function post(msg: Record<string, unknown>) {
  try {
    window.ReactNativeWebView?.postMessage(JSON.stringify(msg));
  } catch {
    // ignore
  }
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createSoftCircleTexture(inner: string, mid: string, outer: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0.0, inner);
  grad.addColorStop(0.45, mid);
  grad.addColorStop(1.0, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function start() {
  const container = document.getElementById('stage') as HTMLDivElement;
  const initP: SimParams = getDefaultSimParams();
  const isSoftwareGl = detectSoftwareWebGL();
  const budget = getQualityBudget(isSoftwareGl, window.devicePixelRatio || 1);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: budget.antialias,
      powerPreference: 'high-performance',
      alpha: true,
    });
  } catch {
    post({ type: 'webglfail' });
    return;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(budget.pixelRatio);
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.shadowMap.enabled = budget.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    post({ type: 'webglfail' });
  });

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  pmrem.dispose();

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const camera = new THREE.PerspectiveCamera(40, width / Math.max(1, height), 0.1, 60);
  camera.position.set(0.0, 0.5, 4.55);
  camera.aspect = width / Math.max(1, height);
  camera.zoom = Math.min(1, camera.aspect / 0.95);
  camera.updateProjectionMatrix();

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.enableZoom = false;
  renderer.domElement.style.touchAction = 'pan-y';
  controls.minDistance = 2.8;
  controls.maxDistance = 10.5;
  controls.maxPolarAngle = Math.PI * 0.62;
  controls.target.set(0, 0.27, 0);
  controls.update();

  const keyLight = new THREE.DirectionalLight(initP.keyColor, initP.keyIntensity * 1.35);
  keyLight.castShadow = budget.shadows;
  if (budget.shadows) {
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.camera.left = -2.0;
    keyLight.shadow.camera.right = 2.0;
    keyLight.shadow.camera.top = 2.0;
    keyLight.shadow.camera.bottom = -2.0;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(initP.rimColor, initP.rimIntensity * 1.15);
  rimLight.position.set(-2.2, 1.8, -3.0);
  scene.add(rimLight);

  const hemiLight = new THREE.HemisphereLight(initP.hemiSkyColor, initP.hemiGroundColor, initP.hemiIntensity);
  scene.add(hemiLight);

  const creature = createMascotCreature(budget.sphereWidthSegments, budget.sphereHeightSegments, initP.baseColor);
  scene.add(creature.root);

  const furSystem = createFastFurSystem(creature.bodyGeometry, initP, budget);
  creature.root.add(furSystem.shellMesh);
  creature.root.add(furSystem.strandMesh);

  const shadowTex = createSoftCircleTexture('rgba(4, 24, 17, 0.62)', 'rgba(4, 24, 17, 0.25)', 'rgba(4, 24, 17, 0.0)');
  const shadowGeo = new THREE.CircleGeometry(1.4, 32);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.9 });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = -0.94;
  scene.add(shadowMesh);

  const moteTex = createSoftCircleTexture('rgba(255, 255, 255, 0.95)', 'rgba(94, 230, 208, 0.55)', 'rgba(52, 201, 138, 0.0)');
  const moteCount = isSoftwareGl ? 24 : 56;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 5.2;
    motePos[i * 3 + 1] = (Math.random() - 0.3) * 3.2;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 3.8 - 0.5;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: '#5EE6D0',
    map: moteTex,
    size: 0.048,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  if (!isSoftwareGl) renderer.compile(scene, camera);

  let boopShockwave = 0;

  // syncFromParams, applied once with the default params exactly like the website widget.
  {
    const p = initP;
    const u = furSystem.sharedUniforms;
    const rad = (p.lightAngle * Math.PI) / 180.0;
    const lx = Math.sin(rad) * 2.8;
    const ly = 2.1;
    const lz = Math.cos(rad) * 2.8;
    keyLight.position.set(lx, ly, lz);
    keyLight.intensity = p.keyIntensity * 1.35;
    keyLight.color.set(p.keyColor);
    rimLight.intensity = p.rimIntensity * 1.15;
    rimLight.color.set(p.rimColor);
    hemiLight.color.set(p.hemiSkyColor);
    hemiLight.groundColor.set(p.hemiGroundColor);
    hemiLight.intensity = p.hemiIntensity;
    u.uKeyLightDir.value.set(lx, ly, lz).normalize();
    u.uKeyLightColor.value.set(p.keyColor);
    u.uKeyLightIntensity.value = p.keyIntensity;
    u.uRimLightColor.value.set(p.rimColor);
    u.uRimIntensity.value = p.rimIntensity;
    u.uEnvSkyColor.value.set(p.hemiSkyColor);
    u.uEnvGroundColor.value.set(p.hemiGroundColor);
    u.uBaseColor.value.set(p.baseColor);
    u.uTipColor.value.set(p.tipColor);
    u.uFurLength.value = p.furLength;
    u.uCurliness.value = p.curliness;
    u.uClumping.value = p.clumping;
    u.uRoughness.value = p.roughness;
    u.uSpecular.value = p.specular;
    u.uWindStrength.value = p.windStrength;
    furSystem.updateDensity(p.furDensity);
    creature.skinMaterial.color.set(p.baseColor).multiplyScalar(0.62);
  }

  window.bhoju = {
    boop: () => {
      creature.triggerBoop(1.0);
      boopShockwave = 1.0;
    },
    setMood: (m: MascotMood) => {
      creature.setMood(m);
      if (m === 'excited' || m === 'happy') boopShockwave = 0.85;
    },
  };

  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2(0, 0);
  const pointerLocalPos = new THREE.Vector3(0, 0, 2);
  const prevPointerLocalPos = new THREE.Vector3(0, 0, 2);
  const pointerVelocity = new THREE.Vector3(0, 0, 0);
  let isPointerOver = false;
  let downX = 0;
  let downY = 0;
  let lastMoveRaycast = 0;

  const updatePointer = (e: PointerEvent, throttle: boolean) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2.0 - 1.0;
    pointerNDC.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2.0 + 1.0;
    const now = performance.now();
    if (throttle && now - lastMoveRaycast < 24) return;
    lastMoveRaycast = now;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObject(creature.bodyMesh, false);
    if (hits.length > 0) {
      prevPointerLocalPos.copy(pointerLocalPos);
      pointerLocalPos.copy(hits[0].point);
      creature.root.worldToLocal(pointerLocalPos);
      if (isPointerOver) {
        pointerVelocity.subVectors(pointerLocalPos, prevPointerLocalPos).multiplyScalar(28.0);
      }
      isPointerOver = true;
    } else {
      isPointerOver = false;
      pointerVelocity.multiplyScalar(0.5);
    }
  };

  // Touch has no hover, so raycast on pointerdown too, otherwise a tap never registers as "over".
  const onPointerDown = (e: PointerEvent) => {
    downX = e.clientX;
    downY = e.clientY;
    updatePointer(e, false);
    if (isPointerOver) controls.enabled = false;
  };
  const onPointerUp = (e: PointerEvent) => {
    controls.enabled = true;
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (dist < 6 && isPointerOver) {
      creature.triggerBoop(1.0);
      boopShockwave = 1.0;
      post({ type: 'boop' });
    }
  };
  const onPointerCancel = () => {
    controls.enabled = true;
  };
  renderer.domElement.addEventListener('pointermove', (e) => updatePointer(e, true));
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);

  const onResize = () => {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    camera.aspect = w / h;
    camera.zoom = Math.min(1, camera.aspect / 0.95);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  new ResizeObserver(onResize).observe(container);
  onResize();

  let lastTickMs = performance.now();
  const inertiaDisp = new THREE.Vector3(0, 0, 0);
  const inertiaVel = new THREE.Vector3(0, 0, 0);
  const forceTmp = new THREE.Vector3(0, 0, 0);
  let elapsedTime = 0;

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      window.setTimeout(cb, 30);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        window.setTimeout(cb, 30);
      }
    };
    window.setTimeout(poll, 5);
  }

  let firstFrame = true;
  function tick() {
    const nowMs = performance.now();
    const dt = Math.min(Math.max((nowMs - lastTickMs) / 1000, 0.001), 0.05);
    lastTickMs = nowMs;
    elapsedTime += dt;

    if (!isSoftwareGl) controls.update();

    if (boopShockwave > 0.001) boopShockwave *= Math.exp(-dt * 2.4);
    else boopShockwave = 0;

    pointerVelocity.multiplyScalar(Math.exp(-dt * 10.0));
    creature.update(dt, pointerNDC);

    forceTmp.set(0, -0.32, 0);
    forceTmp.addScaledVector(creature.velocity, -2.4);
    if (isPointerOver) forceTmp.addScaledVector(pointerVelocity, 1.25);
    forceTmp.addScaledVector(inertiaDisp, -18.0);
    inertiaVel.addScaledVector(forceTmp, dt);
    inertiaVel.multiplyScalar(Math.exp(-4.0 * dt));
    inertiaDisp.addScaledVector(inertiaVel, dt);
    if (inertiaDisp.lengthSq() > 0.95) inertiaDisp.normalize().multiplyScalar(0.97);

    const u = furSystem.sharedUniforms;
    u.uTime.value = elapsedTime;
    u.uPointerLocalPos.value.copy(pointerLocalPos);
    u.uPointerActive.value = isPointerOver ? 1.0 : 0.0;
    u.uInertia.value.copy(inertiaDisp);
    u.uBoopShockwave.value = boopShockwave;

    const shadowScale = 1.0 - creature.root.position.y * 0.42;
    shadowMesh.scale.set(shadowScale, shadowScale, 1.0);
    shadowMesh.position.x = creature.root.position.x * 0.75;
    motes.rotation.y = elapsedTime * 0.045;

    renderer.render(scene, camera);

    if (firstFrame) {
      firstFrame = false;
      post({ type: 'ready' });
    }

    if (isSoftwareGl) afterDraw(tick);
    else requestAnimationFrame(tick);
  }
  tick();
}

try {
  start();
} catch {
  post({ type: 'webglfail' });
}
