import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Doctor Strange style portal — swirling vortex with energy rings and sparks
export default function Portal({ dimension, isAligned, isLocked, scale = 1 }) {
  const groupRef = useRef();
  const ring1Ref = useRef();
  const ring2Ref = useRef();
  const ring3Ref = useRef();
  const sparksRef = useRef();
  const timeRef = useRef(0);

  const glowColor = useMemo(() => new THREE.Color(dimension.portalGlow), [dimension.portalGlow]);
  const innerColors = useMemo(
    () => dimension.colors.map((c) => new THREE.Color(c)),
    [dimension.colors]
  );

  // Enhanced vortex shader — Doctor Strange style
  const vortexMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uColor1: { value: innerColors[0] || new THREE.Color('#ff4500') },
        uColor2: { value: innerColors[1] || new THREE.Color('#7b68ee') },
        uColor3: { value: innerColors[2] || new THREE.Color('#00ff88') },
        uIntensity: { value: 1.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor1;
        uniform vec3 uColor2;
        uniform vec3 uColor3;
        uniform float uIntensity;
        varying vec2 vUv;

        // Noise function for organic feel
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec2 center = vUv - 0.5;
          float dist = length(center);
          float angle = atan(center.y, center.x);

          // Multi-layered spiraling vortex
          float spiral1 = sin(angle * 3.0 + uTime * 3.0 - dist * 18.0) * 0.5 + 0.5;
          float spiral2 = sin(angle * 5.0 - uTime * 2.5 + dist * 14.0) * 0.5 + 0.5;
          float spiral3 = cos(angle * 7.0 + uTime * 1.8 - dist * 22.0) * 0.5 + 0.5;
          float spiral4 = sin(angle * 2.0 + uTime * 4.0 - dist * 10.0) * 0.5 + 0.5;

          // Noise turbulence
          float turb = noise(center * 8.0 + uTime * 0.5) * 0.3;

          // Dark center vortex, bright swirling edges
          float vortex = smoothstep(0.0, 0.25, dist) * smoothstep(0.5, 0.3, dist);
          float innerDark = smoothstep(0.15, 0.0, dist) * 0.5;

          // Color mixing with spirals
          vec3 col = mix(uColor1, uColor2, spiral1 + turb);
          col = mix(col, uColor3, spiral2 * 0.6);
          col += uColor1 * spiral3 * 0.3;

          // Bright energy streaks
          float streaks = pow(spiral4, 3.0) * smoothstep(0.2, 0.45, dist);
          col += vec3(1.0) * streaks * 0.5;

          // Edge glow ring
          float edgeGlow = pow(smoothstep(0.35, 0.48, dist) * smoothstep(0.5, 0.47, dist), 0.5);
          col += (uColor1 + uColor2) * edgeGlow * 2.0;

          // Overall brightness
          col *= uIntensity;

          // Alpha: vortex shape with soft edges
          float alpha = vortex * (1.0 - innerDark) * 0.85;
          alpha += edgeGlow * 0.4;

          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
  }, [innerColors]);

  // Spark particle positions along the ring edge
  const sparkData = useMemo(() => {
    const count = 40;
    const positions = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const r = 0.48 + (Math.random() - 0.5) * 0.1;
      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = Math.sin(angle) * r;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.15;
      velocities.push({
        speed: 0.5 + Math.random() * 2,
        offset: Math.random() * Math.PI * 2,
        radius: r,
      });
    }
    return { positions, velocities, count };
  }, []);

  useFrame((_, delta) => {
    timeRef.current += delta;
    const t = timeRef.current;

    vortexMaterial.uniforms.uTime.value = t;
    vortexMaterial.uniforms.uIntensity.value = isAligned ? 1.8 : 1.0;

    // Rotate rings in opposite directions
    if (ring1Ref.current) ring1Ref.current.rotation.z += delta * (isAligned ? 1.5 : 0.4);
    if (ring2Ref.current) ring2Ref.current.rotation.z -= delta * (isAligned ? 1.2 : 0.3);
    if (ring3Ref.current) ring3Ref.current.rotation.z += delta * (isAligned ? 2.0 : 0.6);

    // Animate sparks
    if (sparksRef.current) {
      const positions = sparksRef.current.geometry.attributes.position;
      for (let i = 0; i < sparkData.count; i++) {
        const v = sparkData.velocities[i];
        const angle = (i / sparkData.count) * Math.PI * 2 + t * v.speed;
        const r = v.radius + Math.sin(t * 3 + v.offset) * 0.05;
        positions.array[i * 3] = Math.cos(angle) * r;
        positions.array[i * 3 + 1] = Math.sin(angle) * r;
        positions.array[i * 3 + 2] = Math.sin(t * 5 + v.offset) * 0.08;
      }
      positions.needsUpdate = true;
    }

    // Locked pulse
    if (groupRef.current && isLocked) {
      const pulse = 1.0 + Math.sin(t * 3) * 0.03;
      groupRef.current.scale.setScalar(scale * pulse);
    }
  });

  return (
    <group ref={groupRef} scale={scale}>
      {/* Outer glow halo */}
      <mesh>
        <ringGeometry args={[0.4, 0.7, 64]} />
        <meshBasicMaterial
          color={glowColor}
          transparent
          opacity={isAligned ? 0.25 : 0.08}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Ring 1 — Main energy ring (thick) */}
      <group ref={ring1Ref}>
        <mesh>
          <torusGeometry args={[0.48, 0.025, 16, 100]} />
          <meshBasicMaterial
            color={glowColor}
            transparent
            opacity={0.9}
          />
        </mesh>
        {/* Energy nodes on ring */}
        {[...Array(12)].map((_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return (
            <mesh key={`n1-${i}`} position={[Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0]}>
              <sphereGeometry args={[0.015, 8, 8]} />
              <meshBasicMaterial
                color={dimension.colors[i % dimension.colors.length]}
              />
            </mesh>
          );
        })}
      </group>

      {/* Ring 2 — Secondary ring (thin, wider) */}
      <group ref={ring2Ref}>
        <mesh>
          <torusGeometry args={[0.52, 0.012, 12, 80]} />
          <meshBasicMaterial
            color={glowColor}
            transparent
            opacity={0.5}
          />
        </mesh>
      </group>

      {/* Ring 3 — Inner detail ring */}
      <group ref={ring3Ref}>
        <mesh>
          <torusGeometry args={[0.44, 0.008, 12, 60]} />
          <meshBasicMaterial
            color={new THREE.Color(dimension.portalGlow).multiplyScalar(1.5)}
            transparent
            opacity={0.6}
          />
        </mesh>
      </group>

      {/* Swirling vortex center */}
      <mesh material={vortexMaterial}>
        <circleGeometry args={[0.5, 64]} />
      </mesh>

      {/* Spark particles around the ring */}
      <points ref={sparksRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={sparkData.count}
            array={sparkData.positions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          color={glowColor}
          size={isAligned ? 0.025 : 0.015}
          transparent
          opacity={0.9}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

      {/* Outer spark burst (for aligned state) */}
      {isAligned && (
        <points>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={20}
              array={(() => {
                const arr = new Float32Array(60);
                for (let i = 0; i < 20; i++) {
                  const a = (i / 20) * Math.PI * 2;
                  const r = 0.55 + Math.random() * 0.15;
                  arr[i * 3] = Math.cos(a) * r;
                  arr[i * 3 + 1] = Math.sin(a) * r;
                  arr[i * 3 + 2] = (Math.random() - 0.5) * 0.2;
                }
                return arr;
              })()}
              itemSize={3}
            />
          </bufferGeometry>
          <pointsMaterial
            color="#ffffff"
            size={0.02}
            transparent
            opacity={0.7}
            sizeAttenuation
            depthWrite={false}
          />
        </points>
      )}
    </group>
  );
}
