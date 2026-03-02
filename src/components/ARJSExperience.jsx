import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import dimensions from '../config/dimensions';

// ── Portal shader (same vortex/glow as before, vanilla Three.js) ──
function createPortalMaterial(dim) {
  const c1 = new THREE.Color(dim.portalGlow);
  const c2 = new THREE.Color(dim.colors[1] || dim.portalGlow);
  const c3 = new THREE.Color(dim.colors[2] || dim.colors[0]);

  return new THREE.ShaderMaterial({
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
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
    `,
    fragmentShader: `
      uniform float uTime; uniform vec3 uColor1, uColor2, uColor3; uniform float uIntensity;
      varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      void main(){
        vec2 c=vUv-0.5; float dist=length(c), angle=atan(c.y,c.x);
        float ring  = exp(-pow((dist-0.44)/0.045,2.0));
        float corona= exp(-pow(max(dist-0.44,0.0)/0.14,1.4))*step(0.43,dist);
        float inner = exp(-pow(max(0.39-dist,0.0)/0.12,1.6))*smoothstep(0.0,0.18,dist);
        float voidM = smoothstep(0.0,0.22,dist);
        float n1=noise(c*5.0+uTime*0.35);
        float sp1=sin(angle*4.0+uTime*2.8-dist*22.0)*0.5+0.5;
        float sp2=cos(angle*6.0-uTime*2.0+dist*17.0)*0.5+0.5;
        float vortex=(sp1*0.5+sp2*0.3+n1*0.2)*smoothstep(0.40,0.0,dist);
        float arc1=pow(sin(angle*9.0+uTime*6.0)*0.5+0.5,4.0);
        float arc2=pow(sin(angle*14.0-uTime*8.5)*0.5+0.5,5.0);
        float arcs=(arc1*0.7+arc2*0.5)*ring;
        vec3 col=mix(uColor1,uColor2,0.25)*(3.0+arcs*3.5)*ring*uIntensity;
        col+=uColor1*1.4*corona*0.7*uIntensity;
        col+=mix(uColor2*0.6,uColor3*0.5,sp1)*inner*0.45;
        col+=mix(uColor2*0.15,uColor3*0.1,noise(c*9.0))*vortex*voidM*0.6;
        float alpha=ring*0.95*uIntensity+corona*0.55+inner*0.3+vortex*voidM*0.45;
        gl_FragColor=vec4(col,clamp(alpha,0.0,1.0));
      }
    `,
  });
}

function createBackdropMaterial(dim) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(dim.portalGlow) },
      uTime:  { value: 0 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uTime; varying vec2 vUv;
      void main(){
        float d=length(vUv-0.5)*2.0;
        float glow=pow(smoothstep(1.0,0.3,d),2.0)*0.35*(0.8+0.2*sin(uTime*1.5));
        gl_FragColor=vec4(uColor*1.5,glow);
      }
    `,
  });
}

// Build one portal group (backdrop + face + torus) for a dimension
function buildPortal(dim) {
  const group = new THREE.Group();
  const faceMat = createPortalMaterial(dim);
  const backMat = createBackdropMaterial(dim);
  const glowColor = new THREE.Color(dim.portalGlow);

  // Glow backdrop
  const backdrop = new THREE.Mesh(new THREE.CircleGeometry(1.1, 64), backMat);
  backdrop.position.z = -0.01;
  group.add(backdrop);

  // Vortex face
  group.add(new THREE.Mesh(new THREE.CircleGeometry(0.52, 128), faceMat));

  // Torus ring
  const torusMat = new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.95 });
  group.add(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 24, 120), torusMat));

  // Outer thin ring
  const outerMat = new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.45 });
  group.add(new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.010, 12, 80), outerMat));

  // Spark particles
  const sparkCount = 50;
  const sparkPos = new Float32Array(sparkCount * 3);
  for (let i = 0; i < sparkCount; i++) {
    const a = (i / sparkCount) * Math.PI * 2;
    const r = 0.46 + (Math.random() - 0.5) * 0.1;
    sparkPos[i * 3] = Math.cos(a) * r;
    sparkPos[i * 3 + 1] = Math.sin(a) * r;
    sparkPos[i * 3 + 2] = (Math.random() - 0.5) * 0.1;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  group.add(new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    color: glowColor, size: 0.014, transparent: true, opacity: 0.9, sizeAttenuation: true, depthWrite: false,
  })));

  return { group, faceMat, backMat };
}

export default function ARJSExperience() {
  const containerRef = useRef(null);

  useEffect(() => {
    // Wait for AR.js to load (injected via script tag in index.html)
    if (!window.THREEx) {
      console.error('AR.js (THREEx) not loaded yet.');
      return;
    }

    const container = containerRef.current;

    // ── Three.js renderer ──
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setClearColor(new THREE.Color('black'), 0);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    Object.assign(renderer.domElement.style, {
      position: 'fixed', top: '0', left: '0',
      width: '100%', height: '100%', zIndex: '5',
    });
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.Camera();
    scene.add(camera);
    scene.add(new THREE.AmbientLight(0xffffff, 1.0));

    // ── AR.js source (webcam) ──
    const arSource = new window.THREEx.ArToolkitSource({ sourceType: 'webcam' });
    arSource.init(() => handleResize());

    // ── AR.js context ──
    const arContext = new window.THREEx.ArToolkitContext({
      cameraParametersUrl:
        'https://cdn.jsdelivr.net/npm/@ar-js-org/ar.js@3.4.5/data/data/camera_para.dat',
      detectionMode: 'mono',
    });
    arContext.init(() => {
      camera.projectionMatrix.copy(arContext.getProjectionMatrix());
    });

    // ── Three markers — one per portal dimension ──
    // Each marker is a standard Hiro/Kanji/barcode. For the demo we use
    // barcode markers 0, 1, 2 (print them from the AR.js barcode marker set).
    // You can swap type:'barcode' for type:'preset',preset:'hiro' to use the
    // single Hiro marker with all portals arranged around it.
    const markerRoots = dimensions.map((dim, i) => {
      const markerRoot = new THREE.Group();
      scene.add(markerRoot);

      new window.THREEx.ArMarkerControls(arContext, markerRoot, {
        type: 'barcode',
        barcodeValue: i,         // barcode marker 0, 1, 2
      });

      // Build portal and place it standing upright above the marker
      const { group, faceMat, backMat } = buildPortal(dim);
      group.position.set(0, 0.6, 0); // 0.6 units above the marker center
      group.scale.setScalar(0.8);     // scale to marker size
      markerRoot.add(group);

      return { markerRoot, faceMat, backMat };
    });

    // ── Resize handler ──
    const handleResize = () => {
      arSource.onResizeElement();
      arSource.copyElementSizeTo(renderer.domElement);
      if (arContext.arController !== null) {
        arSource.copyElementSizeTo(arContext.arController.canvas);
      }
    };
    window.addEventListener('resize', handleResize);

    // ── Animation loop ──
    let animId;
    const startTime = Date.now();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = (Date.now() - startTime) * 0.001;

      if (arSource.ready) {
        arContext.update(arSource.domElement);
      }

      // Update shader uniforms
      markerRoots.forEach(({ faceMat, backMat }) => {
        faceMat.uniforms.uTime.value = t;
        backMat.uniforms.uTime.value = t;
      });

      renderer.render(scene, camera);
    };
    animate();

    // ── Cleanup ──
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{ position: 'fixed', inset: 0, zIndex: 4 }}
    />
  );
}
