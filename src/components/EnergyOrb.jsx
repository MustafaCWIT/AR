import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export default function EnergyOrb({ id, color, position, isCaptured, isTargeted, captureProgress }) {
  const meshRef = useRef();
  const glowRef = useRef();
  const particlesRef = useRef();
  const timeRef = useRef(Math.random() * 100);

  const colorObj = useMemo(() => new THREE.Color(color), [color]);
  const initialPos = useMemo(() => new THREE.Vector3(...position), [position]);

  // Particle positions for orb aura
  const particlePositions = useMemo(() => {
    const positions = new Float32Array(30 * 3);
    for (let i = 0; i < 30; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const r = 0.3 + Math.random() * 0.3;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    return positions;
  }, []);

  useFrame((_, delta) => {
    if (isCaptured) return;
    timeRef.current += delta;
    const t = timeRef.current;

    if (meshRef.current) {
      // Gentle floating drift
      meshRef.current.position.x = initialPos.x + Math.sin(t * 0.5) * 0.3;
      meshRef.current.position.y = initialPos.y + Math.cos(t * 0.7) * 0.2 + Math.sin(t * 0.3) * 0.1;
      meshRef.current.position.z = initialPos.z + Math.sin(t * 0.4) * 0.15;

      // Pulsing scale
      const baseScale = isTargeted ? 1.1 : 0.9;
      const pulse = isTargeted ? Math.sin(t * 4) * 0.1 : Math.sin(t * 2) * 0.05;
      meshRef.current.scale.setScalar(baseScale + pulse);

      // Rotation
      meshRef.current.rotation.y += delta * 0.8;
      meshRef.current.rotation.x += delta * 0.3;
    }

    if (glowRef.current) {
      const glowScale = isTargeted ? 2 + Math.sin(t * 3) * 0.3 : 1.5 + Math.sin(t * 2) * 0.2;
      glowRef.current.scale.setScalar(glowScale);
      glowRef.current.material.opacity = isTargeted ? 0.3 : 0.12;
    }

    if (particlesRef.current) {
      particlesRef.current.rotation.y += delta * 0.5;
      particlesRef.current.rotation.x += delta * 0.2;
    }
  });

  if (isCaptured) return null;

  return (
    <group ref={meshRef} position={position}>
      {/* Core sphere */}
      <mesh>
        <sphereGeometry args={[0.15, 32, 32]} />
        <meshStandardMaterial
          color={colorObj}
          emissive={colorObj}
          emissiveIntensity={isTargeted ? 2 : 0.8}
          metalness={0.3}
          roughness={0.1}
          transparent
          opacity={0.9}
        />
      </mesh>

      {/* Inner bright core */}
      <mesh>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.6} />
      </mesh>

      {/* Outer glow */}
      <mesh ref={glowRef}>
        <sphereGeometry args={[0.2, 16, 16]} />
        <meshBasicMaterial color={colorObj} transparent opacity={0.12} side={THREE.BackSide} />
      </mesh>

      {/* Orbiting particles */}
      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={30}
            array={particlePositions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          color={colorObj}
          size={0.02}
          transparent
          opacity={0.6}
          sizeAttenuation
        />
      </points>

      {/* Capture progress ring (2D overlay handled by CaptureRing) */}
      {isTargeted && captureProgress > 0 && (
        <mesh rotation={[0, 0, 0]}>
          <ringGeometry args={[0.25, 0.28, 64, 1, 0, Math.PI * 2 * captureProgress]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.8} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}
