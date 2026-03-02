import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export default function Portal({ dimension, isAligned, isLocked, scale = 1 }) {
  const groupRef = useRef();
  const torusRef = useRef();
  const haloRef = useRef();
  const sparksRef = useRef();
  const outerSparksRef = useRef();
  const timeRef = useRef(0);

  const c1 = useMemo(() => new THREE.Color(dimension.portalGlow), [dimension.portalGlow]);
  const c2 = useMemo(() => new THREE.Color(dimension.colors[1] || dimension.portalGlow), [dimension.colors]);
  const c3 = useMemo(() => new THREE.Color(dimension.colors[2] || dimension.colors[0]), [dimension.colors]);

  // ── Main portal face (vortex + dark void + glowing ring edge) ──
  const faceMaterial = useMemo(() => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime:      { value: 0 },
      uColor1:    { value: c1 },
      uColor2:    { value: c2 },
      uColor3:    { value: c3 },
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
      uniform vec3  uColor1;
      uniform vec3  uColor2;
      uniform vec3  uColor3;
      uniform float uIntensity;
      varying vec2 vUv;

      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){
        vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }

      void main(){
        vec2 c = vUv - 0.5;
        float dist  = length(c);
        float angle = atan(c.y, c.x);

        // ── Ring glow: bright Gaussian peak at r=0.44 ──
        float ringR = 0.44;
        float ringW = 0.045;
        float ring  = exp(-pow((dist - ringR) / ringW, 2.0));

        // ── Outer corona: soft halo beyond the ring ──
        float corona = exp(-pow(max(dist - ringR, 0.0) / 0.14, 1.4)) * step(ringR - 0.01, dist);

        // ── Inner glow: soft fill inside ring ──
        float inner = exp(-pow(max(ringR - 0.05 - dist, 0.0) / 0.12, 1.6))
                      * smoothstep(0.0, 0.18, dist);

        // ── Dark void at very center ──
        float voidMask = smoothstep(0.0, 0.22, dist);

        // ── Swirling vortex pattern ──
        float n1 = noise(c * 5.0 + uTime * 0.35);
        float n2 = noise(c * 9.0 - uTime * 0.25 + 3.7);
        float sp1 = sin(angle * 4.0 + uTime * 2.8 - dist * 22.0) * 0.5 + 0.5;
        float sp2 = cos(angle * 6.0 - uTime * 2.0 + dist * 17.0) * 0.5 + 0.5;
        float vortex = (sp1*0.5 + sp2*0.3 + n1*0.2) * smoothstep(ringR - 0.04, 0.0, dist);

        // ── Electric arc flicker on the ring ──
        float arc1 = pow(sin(angle * 9.0  + uTime * 6.0) * 0.5 + 0.5, 4.0);
        float arc2 = pow(sin(angle * 14.0 - uTime * 8.5) * 0.5 + 0.5, 5.0);
        float arcs = (arc1 * 0.7 + arc2 * 0.5) * ring;

        // ── Compose colors ──
        vec3 ringCol   = mix(uColor1, uColor2, 0.25) * (3.0 + arcs * 3.5);
        vec3 coronaCol = uColor1 * 1.4;
        vec3 innerCol  = mix(uColor2 * 0.6, uColor3 * 0.5, sp1);
        vec3 voidCol   = mix(uColor2 * 0.15, uColor3 * 0.1, n2) * voidMask;

        vec3 col = vec3(0.0);
        col += ringCol   * ring   * uIntensity;
        col += coronaCol * corona * 0.7 * uIntensity;
        col += innerCol  * inner  * 0.45;
        col += voidCol   * vortex * 0.6;

        // ── Alpha ──
        float alpha = ring * 0.95 * uIntensity;
        alpha += corona * 0.55;
        alpha += inner  * 0.30;
        alpha += vortex * voidMask * 0.45;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
  }), [c1, c2, c3]);

  // ── Outer glow backdrop (large soft disc behind portal) ──
  const backdropMaterial = useMemo(() => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: c1 },
      uTime:  { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }
    `,
    fragmentShader: `
      uniform vec3  uColor;
      uniform float uTime;
      varying vec2 vUv;
      void main(){
        float d = length(vUv - 0.5) * 2.0;
        // Soft radial glow falloff
        float glow = pow(smoothstep(1.0, 0.3, d), 2.0) * 0.35;
        // Pulsing
        glow *= 0.8 + 0.2 * sin(uTime * 1.5);
        gl_FragColor = vec4(uColor * 1.5, glow);
      }
    `,
  }), [c1]);

  // ── Spark particles ──
  const sparkData = useMemo(() => {
    const count = 60;
    const pos = new Float32Array(count * 3);
    const meta = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = 0.44 + (Math.random() - 0.5) * 0.12;
      pos[i * 3]     = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.sin(a) * r;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.1;
      meta.push({ speed: 0.4 + Math.random() * 2.0, offset: Math.random() * Math.PI * 2, r });
    }
    return { pos, meta, count };
  }, []);

  // ── Outer burst sparks ──
  const outerData = useMemo(() => {
    const count = 35;
    const pos = new Float32Array(count * 3);
    const meta = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = 0.55 + Math.random() * 0.25;
      pos[i * 3]     = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.sin(a) * r;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.2;
      meta.push({ speed: 0.3 + Math.random() * 1.5, offset: Math.random() * Math.PI * 2, r });
    }
    return { pos, meta, count };
  }, []);

  useFrame((_, delta) => {
    timeRef.current += delta;
    const t = timeRef.current;

    faceMaterial.uniforms.uTime.value = t;
    faceMaterial.uniforms.uIntensity.value = isAligned ? 1.6 : 1.0;
    backdropMaterial.uniforms.uTime.value = t;

    // Slow rotation of the torus ring
    if (torusRef.current) {
      torusRef.current.rotation.z += delta * (isAligned ? 1.2 : 0.25);
    }
    // Counter-rotate the halo slightly
    if (haloRef.current) {
      haloRef.current.rotation.z -= delta * 0.15;
    }

    // Animate ring sparks
    if (sparksRef.current) {
      const attr = sparksRef.current.geometry.attributes.position;
      for (let i = 0; i < sparkData.count; i++) {
        const m = sparkData.meta[i];
        const a = (i / sparkData.count) * Math.PI * 2 + t * m.speed;
        const r = m.r + Math.sin(t * 3 + m.offset) * 0.04;
        attr.array[i * 3]     = Math.cos(a) * r;
        attr.array[i * 3 + 1] = Math.sin(a) * r;
        attr.array[i * 3 + 2] = Math.sin(t * 5 + m.offset) * 0.07;
      }
      attr.needsUpdate = true;
    }

    // Animate outer sparks
    if (outerSparksRef.current) {
      const attr = outerSparksRef.current.geometry.attributes.position;
      for (let i = 0; i < outerData.count; i++) {
        const m = outerData.meta[i];
        const a = (i / outerData.count) * Math.PI * 2 + t * m.speed * 0.6;
        const r = m.r + Math.sin(t * 2 + m.offset) * 0.06;
        attr.array[i * 3]     = Math.cos(a) * r;
        attr.array[i * 3 + 1] = Math.sin(a) * r;
        attr.array[i * 3 + 2] = Math.cos(t * 4 + m.offset) * 0.12;
      }
      attr.needsUpdate = true;
    }

    // Locked pulse
    if (groupRef.current && isLocked) {
      const pulse = 1.0 + Math.sin(t * 3) * 0.04;
      groupRef.current.scale.setScalar(scale * pulse);
    }
  });

  return (
    <group ref={groupRef} scale={scale}>

      {/* Outer glow backdrop — renders behind everything */}
      <mesh position={[0, 0, -0.05]}>
        <circleGeometry args={[1.1, 64]} />
        <primitive object={backdropMaterial} />
      </mesh>

      {/* Main vortex face */}
      <mesh material={faceMaterial}>
        <circleGeometry args={[0.52, 128]} />
      </mesh>

      {/* 3D torus ring — the glowing electric border */}
      <group ref={torusRef}>
        <mesh>
          <torusGeometry args={[0.46, 0.032, 24, 120]} />
          <meshBasicMaterial color={c1} transparent opacity={0.95} />
        </mesh>
        {/* Small energy nodes evenly spaced on ring */}
        {[...Array(16)].map((_, i) => {
          const a = (i / 16) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0]}>
              <sphereGeometry args={[0.012, 6, 6]} />
              <meshBasicMaterial color={dimension.colors[i % dimension.colors.length]} />
            </mesh>
          );
        })}
      </group>

      {/* Thin secondary ring slightly outside */}
      <group ref={haloRef}>
        <mesh>
          <torusGeometry args={[0.51, 0.010, 12, 80]} />
          <meshBasicMaterial color={c1} transparent opacity={0.45} />
        </mesh>
      </group>

      {/* Ring sparks */}
      <points ref={sparksRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={sparkData.count}
            array={sparkData.pos} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial color={c1} size={isAligned ? 0.022 : 0.014}
          transparent opacity={0.95} sizeAttenuation depthWrite={false} />
      </points>

      {/* Outer burst sparks */}
      <points ref={outerSparksRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={outerData.count}
            array={outerData.pos} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial color={c2} size={isAligned ? 0.018 : 0.010}
          transparent opacity={0.65} sizeAttenuation depthWrite={false} />
      </points>

    </group>
  );
}
