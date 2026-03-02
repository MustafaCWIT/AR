import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { createXRStore, XR } from '@react-three/xr';
import { motion, AnimatePresence } from 'framer-motion';
import Portal from './Portal';
import EnergyOrb from './EnergyOrb';
import CaptureRing from './CaptureRing';
import dimensions from '../config/dimensions';
import { PHASE, THRESHOLDS, TIMING } from '../utils/constants';
import * as THREE from 'three';

// Create XR store for AR session
const xrStore = createXRStore({
  depthSensing: true,
});

// ─── Camera controller — rotates the Three.js camera with phone orientation ───
function CameraController({ orientationRef }) {
  const { camera } = useThree();

  useFrame(() => {
    const { x, y } = orientationRef.current;
    camera.rotation.order = 'YXZ';
    // Smooth lerp so the camera glides rather than snaps
    camera.rotation.y = THREE.MathUtils.lerp(camera.rotation.y, -x * Math.PI * 0.5, 0.06);
    camera.rotation.x = THREE.MathUtils.lerp(camera.rotation.x, -y * Math.PI * 0.25, 0.06);
  });

  return null;
}

// ─── Alignment checker for portals (runs inside Canvas) ───
function AlignmentTracker({ alignedPortals, onAlignPortal, portalPositions }) {
  const { camera } = useThree();
  const timersRef = useRef({});

  useFrame(() => {
    dimensions.forEach((dim, index) => {
      if (alignedPortals.includes(index)) return;

      // Project portal world position to screen NDC
      const worldPos = new THREE.Vector3(...portalPositions[index]);
      const projected = worldPos.clone().project(camera);

      // Distance from screen center in NDC (-1 to 1)
      const dist = Math.sqrt(projected.x * projected.x + projected.y * projected.y);
      // Also check it's in front of camera (z < 1)
      const isInView = projected.z < 1 && projected.z > 0;
      const isAligned = isInView && dist < THRESHOLDS.ALIGN_RADIUS * 3;

      if (isAligned) {
        if (!timersRef.current[index]) {
          timersRef.current[index] = Date.now();
        } else if (Date.now() - timersRef.current[index] > TIMING.ALIGN_LOCK) {
          onAlignPortal(index);
          timersRef.current[index] = null;
        }
      } else {
        timersRef.current[index] = null;
      }
    });
  });

  return null;
}

// ─── Orb tracker for energy capture (runs inside Canvas) ───
function OrbCaptureTracker({ orbs, capturedOrbs, onOrbTargeted, onOrbUntargeted }) {
  const { camera } = useThree();
  const prevRef = useRef(null);

  useFrame(() => {
    let closest = null;
    let closestDist = Infinity;

    orbs.forEach((orb) => {
      if (capturedOrbs.includes(orb.id)) return;

      const worldPos = new THREE.Vector3(...orb.position);
      // Gentle drift offset (matching EnergyOrb animation)
      const t = Date.now() * 0.001;
      worldPos.x += Math.sin(t * 0.5 + orb.id) * 0.15;
      worldPos.y += Math.cos(t * 0.7 + orb.id) * 0.1;

      const projected = worldPos.clone().project(camera);
      const dist = Math.sqrt(projected.x * projected.x + projected.y * projected.y);
      const inView = projected.z < 1 && projected.z > 0;

      if (inView && dist < THRESHOLDS.CAPTURE_RADIUS * 2 && dist < closestDist) {
        closestDist = dist;
        closest = orb;
      }
    });

    const newTarget = closest ? closest.id : null;
    if (newTarget !== prevRef.current) {
      if (prevRef.current !== null) onOrbUntargeted();
      if (newTarget !== null) onOrbTargeted(newTarget);
      prevRef.current = newTarget;
    }
  });

  return null;
}

// ─── Multiverse 3D content (portals in AR space) ───
function MultiverseContent({ alignedPortals, onAlignPortal, orientationRef }) {
  const { viewport } = useThree();

  // Vertical FOV stays constant; only horizontal FOV narrows on portrait.
  // We place portals at fixed angles around the camera so each one looks
  // correct when the user rotates toward it — no more clipping on narrow screens.
  const isPortrait = viewport.aspect < 1;

  // Depth determines apparent size: portal local radius ≈ 0.5,
  // scale × 0.5 = world-space ring radius.
  // Target: ring fills ~45% of screen HEIGHT → radius / (depth × tan(35°)) ≈ 0.45
  //   → radius ≈ depth × 0.7 × 0.45 ≈ depth × 0.315
  // At depth=3: scale = (3 × 0.315) / 0.5 = 1.9 (portrait) / 2.4 (landscape)
  const depth       = isPortrait ? 3.0  : 3.5;
  const portalScale = isPortrait ? 1.85 : 2.4;
  const yaw         = isPortrait ? 38   : 32;   // degrees left/right to side portals

  // Angular placement: portals are at fixed yaw angles around the camera.
  // Each one is centered in the view when the phone is pointed at it.
  const positions = useMemo(() => {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const pos = (angleDeg) => {
      const a = toRad(angleDeg);
      return [Math.sin(a) * depth, 1.2, -Math.cos(a) * depth];
    };
    return [
      pos(-yaw),   // Left  — Candy Volcano
      pos( yaw),   // Right — Space Chocolate
      pos(  0),    // Center — Rainbow Factory (straight ahead)
    ];
  }, [depth, yaw]);

  return (
    <>
      <ambientLight intensity={1.0} />
      <pointLight position={[0, 3, -2]} intensity={2} />

      <CameraController orientationRef={orientationRef} />

      {dimensions.map((dim, index) => {
        const isLocked = alignedPortals.includes(index);
        return (
          <group key={dim.id} position={positions[index]}>
            <Portal
              dimension={dim}
              isAligned={false}
              isLocked={isLocked}
              scale={portalScale}
            />
          </group>
        );
      })}

      <AlignmentTracker
        alignedPortals={alignedPortals}
        onAlignPortal={onAlignPortal}
        portalPositions={positions}
      />
    </>
  );
}

// ─── Dimension 3D content (energy orbs in AR space) ───
function DimensionContent({
  dimension,
  capturedOrbs,
  onOrbTargeted,
  onOrbUntargeted,
  targetedOrb,
  captureProgress,
  orbsData,
}) {
  return (
    <>
      <ambientLight intensity={0.6} />
      <pointLight position={[0, 1.5, 0]} intensity={1} color={dimension.background.accent} />
      <pointLight position={[-1, 0.5, 1]} intensity={0.5} color={dimension.portalGlow} />

      {/* Ambient particles */}
      <DimensionParticles color={dimension.background.particleColor} />

      {orbsData.map((orb) => (
        <EnergyOrb
          key={orb.id}
          id={orb.id}
          color={orb.color}
          position={orb.position}
          isCaptured={capturedOrbs.includes(orb.id)}
          isTargeted={targetedOrb === orb.id}
          captureProgress={targetedOrb === orb.id ? captureProgress : 0}
        />
      ))}

      <OrbCaptureTracker
        orbs={orbsData}
        capturedOrbs={capturedOrbs}
        onOrbTargeted={onOrbTargeted}
        onOrbUntargeted={onOrbUntargeted}
      />
    </>
  );
}

// Floating particles for atmosphere
function DimensionParticles({ color, count = 60 }) {
  const ref = useRef();
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 4;
      arr[i * 3 + 1] = Math.random() * 2;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 4 - 2;
    }
    return arr;
  }, [count]);

  useFrame((_, delta) => {
    if (ref.current) {
      ref.current.rotation.y += delta * 0.03;
    }
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color={color} size={0.015} transparent opacity={0.4} sizeAttenuation depthWrite={false} />
    </points>
  );
}

// ─── Main AR Experience ───
export default function ARExperience({
  phase,
  currentDimension,
  currentDimensionIndex,
  alignedPortals,
  capturedOrbs,
  orientation,
  onAlignPortal,
  onEnterDimension,
  onCaptureOrb,
  onCompleteDimension,
}) {
  // Keep latest orientation in a ref so useFrame can read it without re-renders
  const orientationRef = useRef({ x: 0, y: 0 });
  useEffect(() => {
    orientationRef.current = orientation;
  }, [orientation]);

  const [arSupported, setArSupported] = useState(false);
  const [arActive, setArActive] = useState(false);
  const [targetedOrb, setTargetedOrb] = useState(null);
  const [captureProgress, setCaptureProgress] = useState(0);
  const [captureFlash, setCaptureFlash] = useState(false);
  const [showDimensionSelect, setShowDimensionSelect] = useState(false);
  const captureStartRef = useRef(null);
  const animFrameRef = useRef(null);

  // Check AR support
  useEffect(() => {
    if (navigator.xr) {
      navigator.xr.isSessionSupported('immersive-ar')
        .then((supported) => setArSupported(supported))
        .catch(() => setArSupported(false));
    }
  }, []);

  // Base portal positions used for orb placement (portal visual positions
  // are computed responsively inside MultiverseContent using useThree)
  const portalPositions = useMemo(() => [
    [-1.1, 1.2, -3.0],
    [ 1.1, 1.2, -3.5],
    [ 0.0, 1.2, -5.2],
  ], []);

  // Generate orb positions for current dimension
  const orbsData = useMemo(() => {
    if (!currentDimension) return [];
    // Place orbs in a cloud around where the active portal was
    const basePos = portalPositions[currentDimensionIndex] || [0, 1, -2.5];
    return Array.from({ length: currentDimension.orbCount }, (_, i) => ({
      id: i,
      color: currentDimension.colors[i % currentDimension.colors.length],
      colorName: currentDimension.colorNames[i % currentDimension.colorNames.length],
      position: [
        basePos[0] + (Math.random() - 0.5) * 2.5,
        basePos[1] + (Math.random() - 0.5) * 1.5,
        basePos[2] + (Math.random() - 0.5) * 1.5,
      ],
    }));
  }, [currentDimension, currentDimensionIndex, portalPositions]);

  const currentOrbColor = useMemo(() => {
    if (targetedOrb === null || !currentDimension) return null;
    return currentDimension.colors[targetedOrb % currentDimension.colors.length];
  }, [targetedOrb, currentDimension]);

  // Show dimension select when all portals aligned
  useEffect(() => {
    if (alignedPortals.length >= dimensions.length && phase === PHASE.MULTIVERSE) {
      const timer = setTimeout(() => setShowDimensionSelect(true), 800);
      return () => clearTimeout(timer);
    } else {
      setShowDimensionSelect(false);
    }
  }, [alignedPortals, phase]);

  // Reset targeted orb on phase change
  useEffect(() => {
    setTargetedOrb(null);
    setCaptureProgress(0);
  }, [phase]);

  // Start AR session
  const startAR = useCallback(async () => {
    try {
      await xrStore.enterAR();
      setArActive(true);
    } catch (err) {
      console.warn('Failed to start AR:', err);
      // Fall back to non-AR mode
      setArActive(false);
    }
  }, []);

  // Auto-start AR when entering multiverse phase
  useEffect(() => {
    if (phase === PHASE.MULTIVERSE && arSupported && !arActive) {
      startAR();
    }
  }, [phase, arSupported, arActive, startAR]);

  // Energy capture handlers
  const handleOrbTargeted = useCallback((orbId) => {
    setTargetedOrb(orbId);
    captureStartRef.current = Date.now();
    setCaptureProgress(0);

    const animate = () => {
      if (!captureStartRef.current) return;
      const elapsed = Date.now() - captureStartRef.current;
      const progress = Math.min(elapsed / TIMING.CAPTURE_HOLD, 1);
      setCaptureProgress(progress);

      if (progress >= 1) {
        onCaptureOrb(orbId);
        setCaptureFlash(true);
        setTimeout(() => setCaptureFlash(false), 300);
        setTargetedOrb(null);
        setCaptureProgress(0);
        captureStartRef.current = null;
        return;
      }
      animFrameRef.current = requestAnimationFrame(animate);
    };
    animFrameRef.current = requestAnimationFrame(animate);
  }, [onCaptureOrb]);

  const handleOrbUntargeted = useCallback(() => {
    setTargetedOrb(null);
    setCaptureProgress(0);
    captureStartRef.current = null;
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
  }, []);

  // Cleanup
  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  // Check dimension completion
  useEffect(() => {
    if (phase === PHASE.DIMENSION && currentDimension && capturedOrbs.length >= currentDimension.orbCount) {
      const timer = setTimeout(onCompleteDimension, 1500);
      return () => clearTimeout(timer);
    }
  }, [capturedOrbs, currentDimension, phase, onCompleteDimension]);

  const showAR = phase === PHASE.MULTIVERSE || phase === PHASE.DIMENSION;

  if (!showAR) return null;

  return (
    <>
      {/* WebXR AR Canvas — camera passthrough is automatic */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 5 }}>
        <Canvas
          camera={{ position: [0, 1.5, 0], fov: 70 }}
          gl={{ alpha: true, antialias: true }}
          style={{ background: 'transparent' }}
        >
          <XR store={xrStore}>
            {phase === PHASE.MULTIVERSE && (
              <MultiverseContent
                alignedPortals={alignedPortals}
                onAlignPortal={onAlignPortal}
                orientationRef={orientationRef}
              />
            )}

            {phase === PHASE.DIMENSION && currentDimension && (
              <>
                <CameraController orientationRef={orientationRef} />
                <DimensionContent
                  dimension={currentDimension}
                  capturedOrbs={capturedOrbs}
                  onOrbTargeted={handleOrbTargeted}
                  onOrbUntargeted={handleOrbUntargeted}
                  targetedOrb={targetedOrb}
                  captureProgress={captureProgress}
                  orbsData={orbsData}
                />
              </>
            )}
          </XR>
        </Canvas>
      </div>

      {/* Capture progress ring overlay */}
      <AnimatePresence>
        {targetedOrb !== null && captureProgress > 0 && (
          <CaptureRing
            progress={captureProgress}
            color={currentOrbColor || '#fff'}
            isActive={true}
          />
        )}
      </AnimatePresence>

      {/* Capture flash */}
      <AnimatePresence>
        {captureFlash && (
          <motion.div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 30,
              background: 'rgba(255,255,255,0.25)',
              pointerEvents: 'none',
            }}
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          />
        )}
      </AnimatePresence>

      {/* +100 notification */}
      <AnimatePresence>
        {captureFlash && (
          <motion.div
            style={{
              position: 'fixed',
              top: '40%',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 35,
              pointerEvents: 'none',
              textAlign: 'center',
            }}
            initial={{ opacity: 0, y: 0, scale: 0.5 }}
            animate={{ opacity: [0, 1, 0], y: -40, scale: 1 }}
            transition={{ duration: 0.8 }}
          >
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fff', textShadow: `0 0 20px ${currentOrbColor}` }}>
              +100
            </div>
            <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.8)' }}>
              Energy Captured
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dimension selection overlay */}
      <AnimatePresence>
        {showDimensionSelect && phase === PHASE.MULTIVERSE && (
          <motion.div
            style={{
              position: 'fixed',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 25,
              background: 'rgba(0,0,0,0.5)',
              backdropFilter: 'blur(5px)',
              padding: '1rem',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              style={{ fontSize: '1.2rem', fontWeight: 700, color: '#fff', marginBottom: '0.5rem', textAlign: 'center' }}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              Portals Aligned
            </motion.div>
            <motion.div
              style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)', marginBottom: '2rem', textAlign: 'center' }}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              Choose a dimension to enter
            </motion.div>

            {dimensions.map((dim, index) => (
              <motion.button
                key={dim.id}
                onClick={() => { setShowDimensionSelect(false); onEnterDimension(index); }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1rem',
                  width: '100%',
                  maxWidth: '320px',
                  padding: '1rem 1.25rem',
                  marginBottom: '0.75rem',
                  background: 'rgba(0,0,0,0.7)',
                  border: `1px solid ${dim.portalGlow}40`,
                  borderRadius: '16px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  color: '#fff',
                  pointerEvents: 'auto',
                }}
                initial={{ x: -30, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.4 + index * 0.15 }}
                whileTap={{ scale: 0.97 }}
              >
                <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                  {dim.colors.map((c, ci) => (
                    <div
                      key={ci}
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        background: c,
                        boxShadow: `0 0 6px ${c}80`,
                      }}
                    />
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

      {/* AR start prompt (if AR is supported but session not active) */}
      {arSupported && !arActive && phase === PHASE.MULTIVERSE && (
        <motion.div
          style={{
            position: 'fixed',
            bottom: '6rem',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 25,
            pointerEvents: 'auto',
          }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <button
            onClick={startAR}
            style={{
              padding: '0.8rem 2rem',
              fontSize: '1rem',
              fontWeight: 700,
              color: '#fff',
              background: 'linear-gradient(135deg, #7b68ee, #9b59b6)',
              border: 'none',
              borderRadius: '50px',
              cursor: 'pointer',
              boxShadow: '0 0 20px rgba(123,104,238,0.4)',
            }}
          >
            Launch AR View
          </button>
        </motion.div>
      )}
    </>
  );
}
