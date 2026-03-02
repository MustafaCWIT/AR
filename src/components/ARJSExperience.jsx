/**
 * ARJSExperience
 * Full game loop: camera feed → portals (align) → dimension select → orbs (capture)
 * Uses vanilla Three.js so there's no conflict with AR.js or React Three Fiber.
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import dimensions from '../config/dimensions';
import { PHASE, TIMING, THRESHOLDS } from '../utils/constants';
import CaptureRing from './CaptureRing';

// ─── Shaders ────────────────────────────────────────────────────────────────

function makePortalMat(dim) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {
      uTime:      { value: 0 },
      uColor1:    { value: new THREE.Color(dim.portalGlow) },
      uColor2:    { value: new THREE.Color(dim.colors[1] || dim.portalGlow) },
      uColor3:    { value: new THREE.Color(dim.colors[2] || dim.colors[0]) },
      uIntensity: { value: 1.0 },
      uAligned:   { value: 0.0 },
    },
    vertexShader: `varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime,uIntensity,uAligned; uniform vec3 uColor1,uColor2,uColor3;
      varying vec2 vUv;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      void main(){
        vec2 c=vUv-0.5; float dist=length(c),angle=atan(c.y,c.x);
        float ring=exp(-pow((dist-0.44)/0.045,2.0));
        float corona=exp(-pow(max(dist-0.44,0.0)/0.14,1.4))*step(0.43,dist);
        float inner=exp(-pow(max(0.39-dist,0.0)/0.12,1.6))*smoothstep(0.0,0.18,dist);
        float voidM=smoothstep(0.0,0.22,dist);
        float n1=noise(c*5.0+uTime*0.35);
        float sp1=sin(angle*4.0+uTime*2.8-dist*22.0)*0.5+0.5;
        float sp2=cos(angle*6.0-uTime*2.0+dist*17.0)*0.5+0.5;
        float vortex=(sp1*0.5+sp2*0.3+n1*0.2)*smoothstep(0.40,0.0,dist);
        float arc1=pow(sin(angle*9.0+uTime*6.0)*0.5+0.5,4.0);
        float arc2=pow(sin(angle*14.0-uTime*8.5)*0.5+0.5,5.0);
        float arcs=(arc1*0.7+arc2*0.5)*ring;
        // Aligned: blend toward green
        vec3 alignedColor=vec3(0.0,1.0,0.53);
        vec3 col1=mix(uColor1,alignedColor,uAligned*0.6);
        vec3 col=mix(col1,uColor2,0.25)*(3.0+arcs*3.5)*ring*uIntensity;
        col+=col1*1.4*corona*0.7*uIntensity;
        col+=mix(uColor2*0.6,uColor3*0.5,sp1)*inner*0.45;
        col+=mix(uColor2*0.15,uColor3*0.1,noise(c*9.0))*vortex*voidM*0.6;
        float alpha=ring*0.95*uIntensity+corona*0.55+inner*0.3+vortex*voidM*0.45;
        gl_FragColor=vec4(col,clamp(alpha,0.0,1.0));
      }`,
  });
}

function makeBackdropMat(dim) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(dim.portalGlow) }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uTime; varying vec2 vUv;
      void main(){
        float d=length(vUv-0.5)*2.0;
        float g=pow(smoothstep(1.0,0.3,d),2.0)*0.35*(0.8+0.2*sin(uTime*1.5));
        gl_FragColor=vec4(uColor*1.5,g);
      }`,
  });
}

// ─── Portal mesh builder ─────────────────────────────────────────────────────

function buildPortal(dim) {
  const group   = new THREE.Group();
  const faceMat = makePortalMat(dim);
  const backMat = makeBackdropMat(dim);
  const glow    = new THREE.Color(dim.portalGlow);

  const back = new THREE.Mesh(new THREE.CircleGeometry(1.1, 64), backMat);
  back.position.z = -0.01;
  group.add(back);
  group.add(new THREE.Mesh(new THREE.CircleGeometry(0.52, 128), faceMat));
  group.add(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 24, 120),
    new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.95 })));
  group.add(new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.010, 12, 80),
    new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.45 })));

  const n = 50, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, r = 0.46 + (Math.random() - 0.5) * 0.1;
    pos[i*3]=Math.cos(a)*r; pos[i*3+1]=Math.sin(a)*r; pos[i*3+2]=(Math.random()-0.5)*0.1;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  group.add(new THREE.Points(sg,
    new THREE.PointsMaterial({ color: glow, size: 0.014, transparent: true,
      opacity: 0.9, sizeAttenuation: true, depthWrite: false })));

  return { group, faceMat, backMat };
}

// ─── Orb mesh builder ────────────────────────────────────────────────────────

function buildOrb(color) {
  const group   = new THREE.Group();
  const col     = new THREE.Color(color);
  const coreMat = new THREE.MeshStandardMaterial({
    color: col, emissive: col, emissiveIntensity: 1.2,
    transparent: true, opacity: 0.9,
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 32), coreMat));
  group.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 16),
    new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.7 })));
  const glowMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, side: THREE.BackSide }));
  group.add(glowMesh);

  const pn = 30, pp = new Float32Array(pn * 3);
  for (let i = 0; i < pn; i++) {
    const th = Math.random()*Math.PI*2, ph = Math.random()*Math.PI, r = 0.3+Math.random()*0.2;
    pp[i*3]=r*Math.sin(ph)*Math.cos(th); pp[i*3+1]=r*Math.sin(ph)*Math.sin(th); pp[i*3+2]=r*Math.cos(ph);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  group.add(new THREE.Points(pg,
    new THREE.PointsMaterial({ color: col, size: 0.02, transparent: true, opacity: 0.6, sizeAttenuation: true })));

  return { group, coreMat, glowMesh };
}

// ─── Main component ──────────────────────────────────────────────────────────

export default function ARJSExperience({
  phase, score, currentDimension, currentDimensionIndex, totalDimensions,
  alignedPortals, capturedOrbs,
  onAlignPortal, onEnterDimension, onCaptureOrb, onCompleteDimension,
}) {
  const videoRef  = useRef(null);
  const canvasRef = useRef(null);

  // Three.js refs (stable across renders)
  const rendererRef = useRef(null);
  const sceneRef    = useRef(null);
  const cameraRef   = useRef(null);
  const portalsRef  = useRef([]);
  const orbsRef     = useRef([]);

  // RAF + detection refs
  const rafRef               = useRef(null);
  const gyroTargetRef        = useRef({ x: 0, y: 0 }); // camera target from device orientation
  const gyroActiveRef        = useRef(false);           // true once first orientation event fires
  const alphaBaseRef         = useRef(null);            // baseline alpha for relative yaw
  const touchDragRef         = useRef({ active: false, startX: 0, startY: 0, camY: 0, camX: 0 });
  const camAccumRef          = useRef({ x: -0.25, y: 0 }); // touch-drag accumulated offset
  const alignTimersRef       = useRef({});
  const captureRef           = useRef({ id: null, start: null, rafId: null });
  const completionFiredRef   = useRef(false);
  const capturedLocalRef     = useRef(new Set()); // local tracking before React state propagates

  // Fresh-prop refs for the RAF loop (prevents stale closures)
  const phaseRef               = useRef(phase);
  const alignedPortalsRef      = useRef(alignedPortals);
  const capturedOrbsRef        = useRef(capturedOrbs);
  const currentDimensionRef    = useRef(currentDimension);
  const onAlignPortalRef       = useRef(onAlignPortal);
  const onCaptureOrbRef        = useRef(onCaptureOrb);
  const onCompleteDimensionRef = useRef(onCompleteDimension);

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { alignedPortalsRef.current = alignedPortals; }, [alignedPortals]);
  useEffect(() => { capturedOrbsRef.current = capturedOrbs; }, [capturedOrbs]);
  useEffect(() => { currentDimensionRef.current = currentDimension; }, [currentDimension]);
  useEffect(() => { onAlignPortalRef.current = onAlignPortal; }, [onAlignPortal]);
  useEffect(() => { onCaptureOrbRef.current = onCaptureOrb; }, [onCaptureOrb]);
  useEffect(() => { onCompleteDimensionRef.current = onCompleteDimension; }, [onCompleteDimension]);

  // React UI state
  const [targetedOrbId, setTargetedOrbId]       = useState(null);
  const [captureProgress, setCaptureProgress]   = useState(0);
  const [captureColor, setCaptureColor]         = useState('#fff');
  const [captureFlash, setCaptureFlash]         = useState(false);
  const [showDimensionSelect, setShowDimensionSelect] = useState(false);
  const [aligningIndex, setAligningIndex]       = useState(null);
  const [alignProg, setAlignProg]               = useState(0);
  // iOS needs a user-gesture tap to grant DeviceOrientationEvent permission
  const [needsMotionPermission, setNeedsMotionPermission] = useState(
    typeof DeviceOrientationEvent !== 'undefined' &&
    typeof DeviceOrientationEvent.requestPermission === 'function',
  );

  // ── Stable setup: renderer, camera, video, orientation, RAF ──────────────
  useEffect(() => {
    const video  = videoRef.current;
    const canvas = canvasRef.current;

    // Camera feed
    let stream = null;
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    }).then((s) => { stream = s; video.srcObject = s; video.play().catch(() => {}); })
      .catch((e) => console.warn('Camera:', e));

    // Three.js
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.add(new THREE.AmbientLight(0xffffff, 1.0));
    const pLight = new THREE.PointLight(0xffffff, 1.5);
    pLight.position.set(0, 3, -2);
    scene.add(pLight);

    // FOV is vertical in Three.js. Portrait (9:16) gives a narrow ~43° horizontal FOV at 70°
    // vertical — portals at ±38° would be mostly off-screen. Use wider vertical FOV for portrait.
    const getVerticalFov = () => window.innerHeight > window.innerWidth ? 90 : 72;
    const camera = new THREE.PerspectiveCamera(getVerticalFov(), window.innerWidth / window.innerHeight, 0.01, 100);
    camera.position.set(0, 1.5, 0);
    scene.add(camera);
    cameraRef.current = camera;

    // ── Device orientation (gyroscope) ────────────────────────────────────
    // alpha = compass yaw (0-360°) — changes as user ROTATES phone left/right in aisle
    // beta  = pitch (-180 to 180°) — ~90° when phone is held upright in portrait
    // gamma = roll  (-90 to 90°)   — tilt, not useful for look-around
    const DEG = Math.PI / 180;
    const onOrient = (e) => {
      if (e.alpha === null && e.beta === null) return;
      gyroActiveRef.current = true;

      // Horizontal yaw: track delta from baseline alpha
      if (e.alpha !== null) {
        if (alphaBaseRef.current === null) alphaBaseRef.current = e.alpha;
        let d = e.alpha - alphaBaseRef.current;
        // Normalise wrap-around  (e.g. 350° → 10° = +20°, not -340°)
        if (d > 180) d -= 360;
        if (d < -180) d += 360;
        gyroTargetRef.current.y = -d * DEG; // negative: rotate camera opposite to phone turn
      }

      // Vertical pitch: phone upright ≈ beta 90°, tilt up = more, tilt down = less
      if (e.beta !== null) {
        const pitch = ((e.beta || 0) - 90) * DEG * 0.5;
        gyroTargetRef.current.x = Math.max(-0.5, Math.min(0.3, pitch));
      }
    };
    window.addEventListener('deviceorientation', onOrient);

    // ── Touch drag (primary camera control — works on all platforms) ───────
    const DRAG_SENSITIVITY_H = 2.8; // horizontal radians per screen-width drag
    const DRAG_SENSITIVITY_V = 1.2;
    const VERT_MIN = -0.55, VERT_MAX = 0.15; // clamp vertical look

    const onTouchStart = (e) => {
      const t = e.touches[0];
      touchDragRef.current = {
        active: true,
        startX: t.clientX,
        startY: t.clientY,
        camY: camAccumRef.current.y,
        camX: camAccumRef.current.x,
      };
    };
    const onTouchMove = (e) => {
      if (!touchDragRef.current.active || e.touches.length === 0) return;
      const t = e.touches[0];
      const dx = (t.clientX - touchDragRef.current.startX) / window.innerWidth;
      const dy = (t.clientY - touchDragRef.current.startY) / window.innerHeight;
      camAccumRef.current.y = touchDragRef.current.camY - dx * DRAG_SENSITIVITY_H;
      camAccumRef.current.x = Math.max(VERT_MIN, Math.min(VERT_MAX,
        touchDragRef.current.camX + dy * DRAG_SENSITIVITY_V));
    };
    const onTouchEnd = () => { touchDragRef.current.active = false; };

    // Mouse drag fallback for desktop testing
    const mouseRef = { active: false, startX: 0, startY: 0, camY: 0, camX: 0 };
    const onMouseDown = (e) => {
      mouseRef.active = true;
      mouseRef.startX = e.clientX; mouseRef.startY = e.clientY;
      mouseRef.camY = camAccumRef.current.y; mouseRef.camX = camAccumRef.current.x;
    };
    const onMouseMove = (e) => {
      if (!mouseRef.active) return;
      const dx = (e.clientX - mouseRef.startX) / window.innerWidth;
      const dy = (e.clientY - mouseRef.startY) / window.innerHeight;
      camAccumRef.current.y = mouseRef.camY - dx * DRAG_SENSITIVITY_H;
      camAccumRef.current.x = Math.max(VERT_MIN, Math.min(VERT_MAX,
        mouseRef.camX + dy * DRAG_SENSITIVITY_V));
    };
    const onMouseUp = () => { mouseRef.active = false; };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    // Resize / orientation change → update camera + renderer
    const onResize = () => {
      camera.fov    = getVerticalFov();
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    // RAF loop
    const startTime = Date.now();
    const animate = () => {
      rafRef.current = requestAnimationFrame(animate);
      const t = (Date.now() - startTime) * 0.001;

      // Camera rotation:
      //   Gyro available  → phone heading is primary; touch adds a persistent trim offset
      //   No gyro         → touch drag is the only control
      camera.rotation.order = 'YXZ';
      if (gyroActiveRef.current) {
        camera.rotation.y = THREE.MathUtils.lerp(
          camera.rotation.y,
          gyroTargetRef.current.y + camAccumRef.current.y * 0.25, // touch = small trim
          0.10,
        );
        camera.rotation.x = THREE.MathUtils.lerp(
          camera.rotation.x,
          gyroTargetRef.current.x + camAccumRef.current.x * 0.25,
          0.10,
        );
      } else {
        camera.rotation.y = THREE.MathUtils.lerp(camera.rotation.y, camAccumRef.current.y, 0.12);
        camera.rotation.x = THREE.MathUtils.lerp(camera.rotation.x, camAccumRef.current.x, 0.12);
      }

      const curPhase = phaseRef.current;

      // ── MULTIVERSE: update portals, check alignment ──────────────────────
      if (curPhase === PHASE.MULTIVERSE) {
        portalsRef.current.forEach((p, idx) => {
          p.faceMat.uniforms.uTime.value = t;
          p.backMat.uniforms.uTime.value = t;

          const isAligned = alignedPortalsRef.current.includes(idx);
          p.faceMat.uniforms.uAligned.value = THREE.MathUtils.lerp(
            p.faceMat.uniforms.uAligned.value, isAligned ? 1 : 0, 0.05);
          p.faceMat.uniforms.uIntensity.value = isAligned ? 1.6 : 1.0;

          // Wobble when not aligned
          if (!isAligned) {
            p.group.position.x = p.basePos[0] + Math.sin(t * 1.2 + idx * 2.1) * 0.08;
            p.group.position.y = p.basePos[1] + Math.cos(t * 0.9 + idx * 1.7) * 0.05;
          }

          // Project to NDC to detect alignment
          const worldPos = new THREE.Vector3().setFromMatrixPosition(p.group.matrixWorld);
          const ndc = worldPos.clone().project(camera);
          const dist = Math.sqrt(ndc.x * ndc.x + ndc.y * ndc.y);
          const inView = ndc.z < 1 && ndc.z > 0;
          const centering = inView && dist < THRESHOLDS.ALIGN_RADIUS * 3;

          if (!isAligned) {
            if (centering) {
              if (!alignTimersRef.current[idx]) alignTimersRef.current[idx] = Date.now();
              const elapsed = Date.now() - alignTimersRef.current[idx];
              const prog = Math.min(elapsed / TIMING.ALIGN_LOCK, 1);
              setAligningIndex(idx);
              setAlignProg(prog);
              if (prog >= 1) {
                onAlignPortalRef.current(idx);
                alignTimersRef.current[idx] = null;
              }
            } else {
              alignTimersRef.current[idx] = null;
              setAligningIndex((prev) => prev === idx ? null : prev);
            }
          }
        });

        // All portals aligned → show dimension select
        const allAligned = alignedPortalsRef.current.length >= dimensions.length;
        if (allAligned) setShowDimensionSelect(true);
      }

      // ── DIMENSION: update orbs, check capture ────────────────────────────
      if (curPhase === PHASE.DIMENSION) {
        let closestId = null, closestDist = Infinity;

        orbsRef.current.forEach((orb) => {
          if (capturedOrbsRef.current.includes(orb.id) || capturedLocalRef.current.has(orb.id)) {
            orb.group.visible = false;
            return;
          }
          orb.group.visible = true;

          // Drift animation
          orb.group.position.x = orb.basePos[0] + Math.sin(t * 0.5 + orb.id) * 0.15;
          orb.group.position.y = orb.basePos[1] + Math.cos(t * 0.7 + orb.id) * 0.1;
          orb.group.position.z = orb.basePos[2];
          orb.group.rotation.y += 0.01;

          // Project to NDC
          const worldPos = new THREE.Vector3().setFromMatrixPosition(orb.group.matrixWorld);
          const ndc = worldPos.clone().project(camera);
          const dist = Math.sqrt(ndc.x * ndc.x + ndc.y * ndc.y);
          const inView = ndc.z < 1 && ndc.z > 0;

          if (inView && dist < THRESHOLDS.CAPTURE_RADIUS * 2 && dist < closestDist) {
            closestDist = dist;
            closestId = orb.id;
          }
        });

        // Handle targeting
        const prev = captureRef.current.id;
        if (closestId !== prev) {
          // Untarget old
          if (captureRef.current.rafId) cancelAnimationFrame(captureRef.current.rafId);
          captureRef.current = { id: closestId, start: closestId !== null ? Date.now() : null, rafId: null };
          setTargetedOrbId(closestId);
          setCaptureProgress(0);

          if (closestId !== null) {
            // Start 2-second capture timer
            const captureLoop = () => {
              if (captureRef.current.id !== closestId) return;
              const elapsed = Date.now() - captureRef.current.start;
              const prog = Math.min(elapsed / TIMING.CAPTURE_HOLD, 1);
              setCaptureProgress(prog);
              if (prog >= 1) {
                // Mark locally before React state propagates to prevent re-targeting
                capturedLocalRef.current.add(closestId);
                const orb = orbsRef.current.find((o) => o.id === closestId);
                if (orb) setCaptureColor(orb.color);
                setCaptureFlash(true);
                setTimeout(() => setCaptureFlash(false), 300);
                setTargetedOrbId(null);
                setCaptureProgress(0);
                captureRef.current = { id: null, start: null, rafId: null };
                onCaptureOrbRef.current(closestId);
              } else {
                captureRef.current.rafId = requestAnimationFrame(captureLoop);
              }
            };
            captureRef.current.rafId = requestAnimationFrame(captureLoop);
          }
        }

        // Check dimension completion (guard against repeat calls)
        const totalCaptured = Math.max(capturedOrbsRef.current.length, capturedLocalRef.current.size);
        const allCaptured = totalCaptured >= (currentDimensionRef.current?.orbCount || 999);
        if (allCaptured && !completionFiredRef.current) {
          completionFiredRef.current = true;
          setTimeout(() => onCompleteDimensionRef.current(), 1500);
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafRef.current);
      if (captureRef.current.rafId) cancelAnimationFrame(captureRef.current.rafId);
      window.removeEventListener('deviceorientation', onOrient);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      renderer.dispose();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Build/clear portals when entering MULTIVERSE ──────────────────────────
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Clear old portals
    portalsRef.current.forEach(({ group }) => scene.remove(group));
    portalsRef.current = [];

    if (phase !== PHASE.MULTIVERSE) return;

    setShowDimensionSelect(false);
    alignTimersRef.current = {};

    const isPortrait  = window.innerHeight > window.innerWidth;
    // Portrait: vertical FOV 90° → horizontal FOV ≈ 56° at 9:16.  Keep portals at ±22° so
    // all three fit comfortably and user still needs to deliberately centre each one.
    // Landscape: vertical FOV 72° → horizontal FOV ≈ 100° at 16:9.  Spread further.
    const depth       = isPortrait ? 2.8 : 3.2;
    const yaw         = isPortrait ? 22  : 30;
    const portalScale = isPortrait ? 1.6 : 2.0;
    const angles      = [-yaw, yaw, 0];

    portalsRef.current = dimensions.map((dim, i) => {
      const a = (angles[i] * Math.PI) / 180;
      const { group, faceMat, backMat } = buildPortal(dim);
      const basePos = [Math.sin(a) * depth, 1.2, -Math.cos(a) * depth];
      group.position.set(...basePos);
      group.scale.setScalar(portalScale);
      scene.add(group);
      return { group, faceMat, backMat, basePos, index: i };
    });
  }, [phase]);

  // ── Build/clear orbs when entering DIMENSION ──────────────────────────────
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Clear old orbs
    orbsRef.current.forEach(({ group }) => scene.remove(group));
    orbsRef.current = [];

    if (phase !== PHASE.DIMENSION || !currentDimension) return;

    setTargetedOrbId(null);
    setCaptureProgress(0);
    captureRef.current = { id: null, start: null, rafId: null };
    completionFiredRef.current = false;
    capturedLocalRef.current = new Set();

    // Base position: in front of camera at center-ish
    const basePos = [0, 1.2, -3.0];
    const spread  = { x: 2.0, y: 1.2, z: 1.2 };

    orbsRef.current = Array.from({ length: currentDimension.orbCount }, (_, i) => {
      const color = currentDimension.colors[i % currentDimension.colors.length];
      const { group, coreMat, glowMesh } = buildOrb(color);
      const bp = [
        basePos[0] + (Math.random() - 0.5) * spread.x * 2,
        basePos[1] + (Math.random() - 0.5) * spread.y * 2,
        basePos[2] + (Math.random() - 0.5) * spread.z * 2,
      ];
      group.position.set(...bp);
      scene.add(group);
      return { group, coreMat, glowMesh, id: i, color, basePos: bp };
    });

    // Add colored point light for atmosphere
    const dimLight = new THREE.PointLight(
      new THREE.Color(currentDimension.background.accent), 1.5);
    dimLight.position.set(0, 2, -2);
    scene.add(dimLight);

    return () => scene.remove(dimLight);
  }, [phase, currentDimension]);

  // ── Dimension select handler ──────────────────────────────────────────────
  const handleSelectDimension = useCallback((index) => {
    setShowDimensionSelect(false);
    onEnterDimension(index);
  }, [onEnterDimension]);

  // Next target color for HUD
  const nextOrb = capturedOrbs && currentDimension
    ? currentDimension.colors.find((_, i) => !capturedOrbs.includes(i)) || null
    : null;
  const nextOrbName = nextOrb
    ? currentDimension.colorNames[currentDimension.colors.indexOf(nextOrb)]
    : null;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 4 }}>

      {/* Camera background */}
      <video ref={videoRef} autoPlay playsInline muted
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%',
          objectFit: 'cover', zIndex: 1 }} />

      {/* Three.js overlay */}
      <canvas ref={canvasRef}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 2 }} />

      {/* ── HUD ─────────────────────────────────────────────────────────── */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 10, pointerEvents: 'none' }}>

        {/* Top bar: score + dimension name */}
        <div style={{ display: 'flex', justifyContent: 'space-between',
          alignItems: 'flex-start', padding: '1rem 1.25rem' }}>
          <motion.div key={score}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem',
              background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(10px)',
              padding: '0.5rem 1rem', borderRadius: '20px',
              border: '1px solid rgba(255,255,255,0.12)' }}
            initial={{ scale: 1.25 }} animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 400 }}>
            <span style={{ fontSize: '0.75rem', color: '#fff200' }}>⚡</span>
            <span style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff' }}>
              {(score || 0).toLocaleString()}
            </span>
          </motion.div>

          <AnimatePresence>
            {currentDimension && phase === PHASE.DIMENSION && (
              <motion.div
                style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(10px)',
                  padding: '0.5rem 1rem', borderRadius: '20px',
                  border: `1px solid ${currentDimension.portalGlow}40`, textAlign: 'right' }}
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}>
                <div style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.5)',
                  letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                  Dimension {(currentDimensionIndex || 0) + 1}/{totalDimensions || 3}
                </div>
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: currentDimension.portalGlow }}>
                  {currentDimension.name}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Alignment crosshair (MULTIVERSE) */}
        {phase === PHASE.MULTIVERSE && (
          <div style={{ position: 'absolute', top: '50%', left: '50%',
            transform: 'translate(-50%,-50%)' }}>
            <motion.div style={{
              width: aligningIndex !== null ? '70px' : '55px',
              height: aligningIndex !== null ? '70px' : '55px',
              border: `2px solid ${aligningIndex !== null ? '#00ff88' : 'rgba(255,255,255,0.35)'}`,
              borderRadius: '50%',
              transition: 'all 0.2s',
              boxShadow: aligningIndex !== null ? '0 0 12px #00ff8880' : 'none',
            }}
              animate={{ opacity: [0.4, 0.8, 0.4] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            {/* Alignment fill arc */}
            {aligningIndex !== null && alignProg > 0 && (
              <svg style={{ position: 'absolute', top: '-7px', left: '-7px' }}
                width="84" height="84" viewBox="0 0 84 84">
                <circle cx="42" cy="42" r="35" fill="none" stroke="#00ff88"
                  strokeWidth="3" strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 35}
                  strokeDashoffset={2 * Math.PI * 35 * (1 - alignProg)}
                  transform="rotate(-90 42 42)"
                  style={{ filter: 'drop-shadow(0 0 4px #00ff88)' }} />
              </svg>
            )}
            <div style={{
              position: 'absolute', top: '50%', left: '50%',
              transform: 'translate(-50%,-50%)',
              width: '6px', height: '6px',
              background: 'rgba(255,255,255,0.6)', borderRadius: '50%',
            }} />
          </div>
        )}

        {/* Orb viewfinder (DIMENSION) */}
        {phase === PHASE.DIMENSION && (
          <div style={{ position: 'absolute', top: '50%', left: '50%',
            transform: 'translate(-50%,-50%)', width: '120px', height: '120px' }}>
            {[
              { top: 0, left: 0, borderTop: '2px solid rgba(255,255,255,0.4)', borderLeft: '2px solid rgba(255,255,255,0.4)' },
              { top: 0, right: 0, borderTop: '2px solid rgba(255,255,255,0.4)', borderRight: '2px solid rgba(255,255,255,0.4)' },
              { bottom: 0, left: 0, borderBottom: '2px solid rgba(255,255,255,0.4)', borderLeft: '2px solid rgba(255,255,255,0.4)' },
              { bottom: 0, right: 0, borderBottom: '2px solid rgba(255,255,255,0.4)', borderRight: '2px solid rgba(255,255,255,0.4)' },
            ].map((s, i) => (
              <div key={i} style={{ position: 'absolute', width: '20px', height: '20px', ...s }} />
            ))}
          </div>
        )}

        {/* Target color indicator (DIMENSION) */}
        <AnimatePresence>
          {phase === PHASE.DIMENSION && nextOrb && (
            <motion.div
              style={{
                position: 'absolute', top: '5.5rem', left: '50%',
                transform: 'translateX(-50%)',
                display: 'flex', alignItems: 'center', gap: '0.5rem',
                background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(10px)',
                padding: '0.6rem 1.2rem', borderRadius: '25px',
                border: `1px solid ${nextOrb}40`,
              }}
              initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <div style={{ width: 12, height: 12, borderRadius: '50%',
                background: nextOrb, boxShadow: `0 0 6px ${nextOrb}` }} />
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#fff' }}>
                Capture <span style={{ color: nextOrb }}>{nextOrbName}</span> Energy
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom bar */}
        <div style={{ position: 'absolute', bottom: '2rem', left: '1.25rem', right: '1.25rem' }}>
          {/* Orb dots (DIMENSION) */}
          {phase === PHASE.DIMENSION && currentDimension && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              {Array.from({ length: currentDimension.orbCount }).map((_, i) => {
                const captured = capturedOrbs.includes(i);
                const col = currentDimension.colors[i % currentDimension.colors.length];
                return (
                  <motion.div key={i}
                    style={{
                      width: 12, height: 12, borderRadius: '50%',
                      background: captured ? col : 'rgba(255,255,255,0.15)',
                      border: `1px solid ${captured ? col : 'rgba(255,255,255,0.2)'}`,
                      boxShadow: captured ? `0 0 8px ${col}80` : 'none',
                    }}
                    animate={captured ? { scale: [1.3, 1] } : {}} />
                );
              })}
            </div>
          )}

          {/* Alignment hint (MULTIVERSE) */}
          {phase === PHASE.MULTIVERSE && (
            <motion.div
              style={{
                textAlign: 'center', background: 'rgba(0,0,0,0.5)',
                backdropFilter: 'blur(10px)', padding: '0.6rem 1.5rem',
                borderRadius: '20px', border: '1px solid rgba(255,255,255,0.1)',
                fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)',
              }}
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            >
              Move phone to align portals — {alignedPortals.length}/{dimensions.length} locked
            </motion.div>
          )}
        </div>
      </div>

      {/* Capture ring (2-second hold progress) */}
      <AnimatePresence>
        {targetedOrbId !== null && captureProgress > 0 && (
          <CaptureRing progress={captureProgress} color={captureColor} isActive={true} />
        )}
      </AnimatePresence>

      {/* Capture flash */}
      <AnimatePresence>
        {captureFlash && (
          <motion.div
            style={{ position: 'fixed', inset: 0, zIndex: 30,
              background: `rgba(255,255,255,0.25)`, pointerEvents: 'none' }}
            initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.3 }}
          />
        )}
      </AnimatePresence>

      {/* +100 energy popup */}
      <AnimatePresence>
        {captureFlash && (
          <motion.div
            style={{ position: 'fixed', top: '40%', left: '50%',
              transform: 'translateX(-50%)', zIndex: 35, pointerEvents: 'none', textAlign: 'center' }}
            initial={{ opacity: 0, y: 0, scale: 0.5 }}
            animate={{ opacity: [0, 1, 0], y: -50, scale: 1 }}
            transition={{ duration: 0.9 }}
          >
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fff',
              textShadow: `0 0 20px ${captureColor}` }}>+100</div>
            <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.8)' }}>Energy Captured</div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dimension select panel */}
      <AnimatePresence>
        {showDimensionSelect && phase === PHASE.MULTIVERSE && (
          <motion.div
            style={{
              position: 'fixed', inset: 0, zIndex: 25,
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center',
              background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)', padding: '1.5rem',
            }}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          >
            <motion.div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#fff',
              marginBottom: '0.4rem', textAlign: 'center' }}
              initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }}>
              Portals Aligned
            </motion.div>
            <motion.div style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)',
              marginBottom: '2rem', textAlign: 'center' }}
              initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }}>
              Choose a dimension to enter
            </motion.div>
            {dimensions.map((dim, i) => (
              <motion.button key={dim.id}
                onClick={() => handleSelectDimension(i)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '1rem',
                  width: '100%', maxWidth: '320px', padding: '1rem 1.25rem',
                  marginBottom: '0.75rem', background: 'rgba(0,0,0,0.7)',
                  border: `1px solid ${dim.portalGlow}40`, borderRadius: '16px',
                  cursor: 'pointer', textAlign: 'left', color: '#fff', pointerEvents: 'auto',
                }}
                initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.4 + i * 0.15 }} whileTap={{ scale: 0.97 }}>
                <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                  {dim.colors.map((c, ci) => (
                    <div key={ci} style={{ width: 10, height: 10, borderRadius: '50%',
                      background: c, boxShadow: `0 0 6px ${c}80` }} />
                  ))}
                </div>
                <div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 600 }}>{dim.name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)' }}>{dim.subtitle}</div>
                </div>
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* iOS motion permission prompt — must be triggered from a direct user tap */}
      <AnimatePresence>
        {needsMotionPermission && (
          <motion.div
            style={{
              position: 'fixed', inset: 0, zIndex: 40,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)',
            }}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          >
            <motion.button
              onClick={async () => {
                try {
                  const result = await DeviceOrientationEvent.requestPermission();
                  if (result === 'granted') {
                    alphaBaseRef.current = null; // reset baseline after permission granted
                  }
                } catch {/* ignore */}
                setNeedsMotionPermission(false);
              }}
              style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center',
                gap: '0.75rem', padding: '1.5rem 2.5rem',
                background: 'rgba(123,104,238,0.25)',
                border: '1px solid rgba(123,104,238,0.6)', borderRadius: '20px',
                cursor: 'pointer', color: '#fff', pointerEvents: 'auto',
              }}
              whileTap={{ scale: 0.95 }}
            >
              <span style={{ fontSize: '2rem' }}>📱</span>
              <span style={{ fontSize: '1rem', fontWeight: 700 }}>Tap to Enable AR Rotation</span>
              <span style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.6)', textAlign: 'center', maxWidth: '220px' }}>
                Allows the app to track your phone movement for the AR experience
              </span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
