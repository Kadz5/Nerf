import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BlasterDefinition, OutfitDefinition } from '../types/game';
import { buildBlasterModel, buildCharacterModel } from './models';
import { createContactShadowTexture } from './proceduralTextures';

interface LobbyShowcaseProps {
  blaster: BlasterDefinition;
  outfit: OutfitDefinition;
  focusMode: 'character' | 'blaster';
  themeColor: string;
}

export const LobbyShowcase: React.FC<LobbyShowcaseProps> = ({
  blaster,
  outfit,
  focusMode,
  themeColor,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({ blaster, outfit, focusMode, themeColor });
  propsRef.current = { blaster, outfit, focusMode, themeColor };

  const rebuildSubjectRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B101B');
    scene.fog = new THREE.FogExp2('#0B101B', 0.042);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      80
    );
    camera.position.set(0.35, 1.55, 4.4);

    // Three-point warm/cool studio lighting
    const hemi = new THREE.HemisphereLight('#60A5FA', '#0F172A', 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF7ED', 2.2);
    keyLight.position.set(4, 6, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -3;
    keyLight.shadow.camera.right = 3;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -3;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38BDF8', 1.4);
    rimLight.position.set(-4, 3.5, -4);
    scene.add(rimLight);

    // Showroom arena floor + pedestal
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(24, 48),
      new THREE.MeshStandardMaterial({
        color: '#0E1525',
        roughness: 0.72,
        metalness: 0.2,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const gridHelper = new THREE.GridHelper(32, 32, '#1E3A8A', '#172554');
    gridHelper.position.y = 0.01;
    scene.add(gridHelper);

    const pedestalGroup = new THREE.Group();
    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.4, 0.16, 36),
      new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.35, metalness: 0.6 })
    );
    baseDisc.position.y = 0.08;
    baseDisc.receiveShadow = true;
    pedestalGroup.add(baseDisc);

    const neonRingMat = new THREE.MeshStandardMaterial({
      color: propsRef.current.themeColor,
      emissive: propsRef.current.themeColor,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const neonRing = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.03, 12, 48), neonRingMat);
    neonRing.rotation.x = Math.PI / 2;
    neonRing.position.y = 0.16;
    pedestalGroup.add(neonRing);
    scene.add(pedestalGroup);

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 2.1),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.165;
    scene.add(contactShadow);

    const subjectPivot = new THREE.Group();
    subjectPivot.position.y = 0.16;
    scene.add(subjectPivot);

    const buildSubject = () => {
      while (subjectPivot.children.length > 0) {
        subjectPivot.remove(subjectPivot.children[0]);
      }
      const { blaster: b, outfit: o, focusMode: fm, themeColor: tc } = propsRef.current;
      neonRingMat.color.set(tc);
      neonRingMat.emissive.set(tc);

      if (fm === 'blaster') {
        const bModel = buildBlasterModel(b);
        bModel.scale.setScalar(2.35);
        bModel.rotation.y = Math.PI * 0.42;
        bModel.position.set(0, 0.95, 0);
        subjectPivot.add(bModel);
        contactShadow.position.y = 0.165;
      } else {
        const char = buildCharacterModel(o, b);
        char.group.rotation.y = Math.PI * 0.88;
        subjectPivot.add(char.group);
      }
    };
    rebuildSubjectRef.current = buildSubject;
    buildSubject();

    // Drag rotation interaction
    let isDragging = false;
    let lastX = 0;
    let targetYaw = 0.25;
    let currentYaw = 0.25;
    let camDist = 4.4;
    let camY = 1.45;
    let targetLookY = 1.05;
    let currentLookY = 1.05;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      targetYaw += dx * 0.01;
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      if (!isDragging) {
        targetYaw += dt * 0.25;
      }

      const isBlasterFocus = propsRef.current.focusMode === 'blaster';
      const goalDist = isBlasterFocus ? 3.2 : 4.4;
      const goalCamY = isBlasterFocus ? 1.35 : 1.5;
      const goalLookY = isBlasterFocus ? 1.05 : 1.05;

      currentYaw = THREE.MathUtils.damp(currentYaw, targetYaw, 6, dt);
      camDist = THREE.MathUtils.damp(camDist, goalDist, 5, dt);
      camY = THREE.MathUtils.damp(camY, goalCamY, 5, dt);
      currentLookY = THREE.MathUtils.damp(currentLookY, goalLookY, 5, dt);

      subjectPivot.rotation.y = currentYaw;
      if (isBlasterFocus && subjectPivot.children[0]) {
        subjectPivot.children[0].position.y = 0.95 + Math.sin(elapsed * 2) * 0.05;
      }

      camera.position.set(0.25, camY, camDist);
      camera.lookAt(0, currentLookY, 0);

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  useEffect(() => {
    rebuildSubjectRef.current?.();
  }, [blaster.id, outfit.id, focusMode, themeColor]);

  return <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />;
};
