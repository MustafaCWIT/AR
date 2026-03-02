import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { motion, AnimatePresence } from 'framer-motion';
import EnergyOrb from './EnergyOrb';
import CaptureRing from './CaptureRing';
import { THRESHOLDS, TIMING } from '../utils/constants';
import * as THREE from 'three';

// Background particles for atmosphere
function DimensionParticles({ color, count = 80 }) {
  const ref = useRef();
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 10;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 10;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 8;
    }
    return arr;
  }, [count]);

  useFrame((_, delta) => {
    if (ref.current) {
      ref.current.rotation.y += delta * 0.05;
      ref.current.rotation.x += delta * 0.02;
    }
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color={color} size={0.03} transparent opacity={0.5} sizeAttenuation />
    </points>
  );
}

// Orb targeting logic (runs inside Canvas)
function OrbTracker({ orbs, orientation, capturedOrbs, onOrbTargeted, onOrbUntargeted }) {
  const { camera, size } = useThree();
  const prevTargetRef = useRef(null);

  useFrame(() => {
    // Screen center in NDC
    const centerX = 0;
    const centerY = 0;

    let closestOrb = null;
    let closestDist = Infinity;

    orbs.forEach((orb) => {
      if (capturedOrbs.includes(orb.id)) return;

      // Project orb world position to screen
      const worldPos = new THREE.Vector3(
        orb.position[0] + Math.sin(Date.now() * 0.0005) * 0.3,
        orb.position[1] + Math.cos(Date.now() * 0.0007) * 0.2,
        orb.position[2] + Math.sin(Date.now() * 0.0004) * 0.15
      );

      // Offset by orientation (simulating camera movement)
      worldPos.x -= orientation.x * 2;
      worldPos.y -= orientation.y * 1.5;

      const projected = worldPos.clone().project(camera);
      const dist = Math.sqrt(projected.x * projected.x + projected.y * projected.y);

      if (dist < THRESHOLDS.CAPTURE_RADIUS && dist < closestDist) {
        closestDist = dist;
        closestOrb = orb;
      }
    });

    const newTarget = closestOrb ? closestOrb.id : null;
    if (newTarget !== prevTargetRef.current) {
      if (prevTargetRef.current !== null) onOrbUntargeted(prevTargetRef.current);
      if (newTarget !== null) onOrbTargeted(newTarget);
      prevTargetRef.current = newTarget;
    }
  });

  return null;
}

function DimensionScene({ dimension, orientation, capturedOrbs, onOrbTargeted, onOrbUntargeted, targetedOrb, captureProgress }) {
  // Generate orb positions based on dimension
  const orbs = useMemo(() => {
    return Array.from({ length: dimension.orbCount }, (_, i) => ({
      id: i,
      color: dimension.colors[i % dimension.colors.length],
      colorName: dimension.colorNames[i % dimension.colorNames.length],
      position: [
        (Math.random() - 0.5) * 4,
        (Math.random() - 0.5) * 3,
        -2 + Math.random() * -2,
      ],
    }));
  }, [dimension]);

  return (
    <>
      <ambientLight intensity={0.2} />
      <pointLight position={[0, 2, 3]} intensity={0.8} color={dimension.background.accent} />
      <pointLight position={[-2, -1, 2]} intensity={0.4} color={dimension.portalGlow} />

      <DimensionParticles color={dimension.background.particleColor} />

      {/* Camera movement based on orientation */}
      <group position={[-orientation.x * 1.5, -orientation.y * 1, 0]}>
        {orbs.map((orb) => (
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
      </group>

      <OrbTracker
        orbs={orbs}
        orientation={orientation}
        capturedOrbs={capturedOrbs}
        onOrbTargeted={onOrbTargeted}
        onOrbUntargeted={onOrbUntargeted}
      />
    </>
  );
}

export default function DimensionView({
  dimension,
  orientation,
  capturedOrbs,
  onCaptureOrb,
  onComplete,
}) {
  const [targetedOrb, setTargetedOrb] = useState(null);
  const [captureProgress, setCaptureProgress] = useState(0);
  const captureTimerRef = useRef(null);
  const captureStartRef = useRef(null);
  const animFrameRef = useRef(null);
  const [captureFlash, setCaptureFlash] = useState(false);

  const currentOrbColor = useMemo(() => {
    if (targetedOrb === null) return null;
    const orbIndex = targetedOrb % dimension.colors.length;
    return dimension.colors[orbIndex];
  }, [targetedOrb, dimension.colors]);

  const currentOrbColorName = useMemo(() => {
    if (targetedOrb === null) return null;
    const orbIndex = targetedOrb % dimension.colorNames.length;
    return dimension.colorNames[orbIndex];
  }, [targetedOrb, dimension.colorNames]);

  // Next target color to capture
  const nextTarget = useMemo(() => {
    for (let i = 0; i < dimension.orbCount; i++) {
      if (!capturedOrbs.includes(i)) {
        return {
          color: dimension.colors[i % dimension.colors.length],
          name: dimension.colorNames[i % dimension.colorNames.length],
        };
      }
    }
    return null;
  }, [capturedOrbs, dimension]);

  const handleOrbTargeted = useCallback((orbId) => {
    setTargetedOrb(orbId);
    captureStartRef.current = Date.now();
    setCaptureProgress(0);

    // Start capture progress animation
    const animate = () => {
      const elapsed = Date.now() - captureStartRef.current;
      const progress = Math.min(elapsed / TIMING.CAPTURE_HOLD, 1);
      setCaptureProgress(progress);

      if (progress >= 1) {
        // Captured!
        onCaptureOrb(orbId);
        setCaptureFlash(true);
        setTimeout(() => setCaptureFlash(false), 300);
        setTargetedOrb(null);
        setCaptureProgress(0);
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

  // Cleanup animation frame on unmount
  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  // Check completion
  useEffect(() => {
    if (capturedOrbs.length >= dimension.orbCount) {
      const timer = setTimeout(onComplete, 1500);
      return () => clearTimeout(timer);
    }
  }, [capturedOrbs, dimension.orbCount, onComplete]);

  return (
    <>
      {/* Dimension background */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 1,
          background: `radial-gradient(ellipse at center, ${dimension.background.secondary} 0%, ${dimension.background.primary} 70%, #000 100%)`,
        }}
      />

      {/* 3D Scene */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 5 }}>
        <Canvas
          camera={{ position: [0, 0, 4], fov: 65 }}
          style={{ background: 'transparent' }}
          gl={{ alpha: true }}
        >
          <DimensionScene
            dimension={dimension}
            orientation={orientation}
            capturedOrbs={capturedOrbs}
            onOrbTargeted={handleOrbTargeted}
            onOrbUntargeted={handleOrbUntargeted}
            targetedOrb={targetedOrb}
            captureProgress={captureProgress}
          />
        </Canvas>
      </div>

      {/* Capture progress ring */}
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
              background: 'rgba(255,255,255,0.3)',
              pointerEvents: 'none',
            }}
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          />
        )}
      </AnimatePresence>

      {/* Capture success notification */}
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
            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#fff', textShadow: `0 0 20px ${currentOrbColor}` }}>
              +100
            </div>
            <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.7)' }}>
              Energy Captured
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
