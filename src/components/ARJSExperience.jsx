import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import dimensions from '../config/dimensions';

// ── Portal shader ─────────────────────────────────────────────────────────────
function createPortalMaterial(dim) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime:      { value: 0 },
      uColor1:    { value: new THREE.Color(dim.portalGlow) },
      uColor2:    { value: new THREE.Color(dim.colors[1] || dim.portalGlow) },
      uColor3:    { value: new THREE.Color(dim.colors[2] || dim.colors[0]) },
      uIntensity: { value: 1.0 },
    },
    vertexShader: `varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uColor1,uColor2,uColor3; uniform float uIntensity;
      varying vec2 vUv;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      void main(){
        vec2 c=vUv-0.5; float dist=length(c),angle=atan(c.y,c.x);
        float ring  =exp(-pow((dist-0.44)/0.045,2.0));
        float corona=exp(-pow(max(dist-0.44,0.0)/0.14,1.4))*step(0.43,dist);
        float inner =exp(-pow(max(0.39-dist,0.0)/0.12,1.6))*smoothstep(0.0,0.18,dist);
        float voidM =smoothstep(0.0,0.22,dist);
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
      }`,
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

function buildPortalGroup(dim) {
  const group   = new THREE.Group();
  const faceMat = createPortalMaterial(dim);
  const backMat = createBackdropMaterial(dim);
  const glow    = new THREE.Color(dim.portalGlow);

  const back = new THREE.Mesh(new THREE.CircleGeometry(1.1, 64), backMat);
  back.position.z = -0.01;
  group.add(back);
  group.add(new THREE.Mesh(new THREE.CircleGeometry(0.52, 128), faceMat));
  group.add(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 24, 120),
    new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.95 })));
  group.add(new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.010, 12, 80),
    new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.45 })));

  // Spark particles
  const n = 50;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, r = 0.46 + (Math.random() - 0.5) * 0.1;
    pos[i*3]=Math.cos(a)*r; pos[i*3+1]=Math.sin(a)*r; pos[i*3+2]=(Math.random()-0.5)*0.1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  group.add(new THREE.Points(geo,
    new THREE.PointsMaterial({ color: glow, size: 0.014, transparent: true,
      opacity: 0.9, sizeAttenuation: true, depthWrite: false })));

  return { group, faceMat, backMat };
}

export default function ARJSExperience() {
  const videoRef     = useRef(null);
  const canvasRef    = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    const video     = videoRef.current;
    const canvas    = canvasRef.current;

    // ── 1. Start camera immediately — never a black screen ──────────────────
    let stream = null;
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    }).then((s) => {
      stream = s;
      video.srcObject = s;
      video.play().catch(() => {});
    }).catch((err) => console.warn('Camera error:', err));

    // ── 2. Three.js renderer (transparent over camera video) ─────────────────
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);

    const scene  = new THREE.Scene();
    // Use a perspective camera for the fallback (non-AR) mode
    const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 100);
    camera.position.set(0, 1.5, 0);
    scene.add(camera);
    scene.add(new THREE.AmbientLight(0xffffff, 1.0));

    // ── 3. Build portals at angular positions around the camera ──────────────
    const isPortrait = window.innerHeight > window.innerWidth;
    const depth      = isPortrait ? 3.0 : 3.5;
    const yawDeg     = isPortrait ? 38  : 32;
    const portalScale = isPortrait ? 1.85 : 2.4;

    const toRad = (d) => d * Math.PI / 180;
    const angles = [-yawDeg, yawDeg, 0]; // left, right, center
    const portals = dimensions.map((dim, i) => {
      const a = toRad(angles[i]);
      const { group, faceMat, backMat } = buildPortalGroup(dim);
      group.position.set(Math.sin(a) * depth, 1.2, -Math.cos(a) * depth);
      group.scale.setScalar(portalScale);
      scene.add(group);
      return { group, faceMat, backMat };
    });

    // ── 4. Device orientation → camera rotation ──────────────────────────────
    const orient = { x: 0, y: 0 };
    const handleOrientation = (e) => {
      if (e.gamma === null) return;
      orient.x = Math.max(-1, Math.min(1, (e.gamma || 0) / 45));
      orient.y = Math.max(-1, Math.min(1, ((e.beta  || 0) - 45) / 45));
    };
    window.addEventListener('deviceorientation', handleOrientation);

    // ── 5. AR.js marker tracking (optional enhancement) ──────────────────────
    // When a marker is detected the portal moves to anchor on it.
    let arContext = null;
    let arMarkerRoots = [];

    const initARJS = () => {
      if (!window.THREEx) return; // AR.js CDN not loaded yet — skip

      // Replace the perspective camera with AR.js camera
      const arCamera = new THREE.Camera();
      scene.add(arCamera);

      const arSource = new window.THREEx.ArToolkitSource({ sourceType: 'webcam' });
      arSource.init(() => {
        arSource.onResizeElement();
        arSource.copyElementSizeTo(canvas);
      });

      arContext = new window.THREEx.ArToolkitContext({
        cameraParametersUrl:
          'https://cdn.jsdelivr.net/npm/@ar-js-org/ar.js@3.4.5/data/data/camera_para.dat',
        detectionMode: 'mono',
      });
      arContext.init(() => {
        arCamera.projectionMatrix.copy(arContext.getProjectionMatrix());
      });

      // One barcode marker per portal dimension
      arMarkerRoots = dimensions.map((dim, i) => {
        const root = new THREE.Group();
        scene.add(root);
        new window.THREEx.ArMarkerControls(arContext, root, {
          type: 'barcode', barcodeValue: i,
        });
        // Attach the portal group to this marker root when marker is found
        return { root, dimIndex: i };
      });
    };

    // Try immediately, then retry once after 2s in case CDN hasn't loaded yet
    initARJS();
    const arRetry = setTimeout(initARJS, 2000);

    // ── 6. Resize ─────────────────────────────────────────────────────────────
    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    // ── 7. Animation loop ─────────────────────────────────────────────────────
    let rafId;
    const startTime = Date.now();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = (Date.now() - startTime) * 0.001;

      // Smooth camera rotation from device orientation
      camera.rotation.order = 'YXZ';
      camera.rotation.y = THREE.MathUtils.lerp(camera.rotation.y, -orient.x * Math.PI * 0.5, 0.06);
      camera.rotation.x = THREE.MathUtils.lerp(camera.rotation.x, -orient.y * Math.PI * 0.25, 0.06);

      // Update shader uniforms
      portals.forEach(({ faceMat, backMat }) => {
        faceMat.uniforms.uTime.value = t;
        backMat.uniforms.uTime.value = t;
      });

      // AR.js update (when loaded)
      if (arContext && window.THREEx) {
        const src = arContext._arToolkitSource;
        if (src && src.ready) arContext.update(src.domElement);

        // If marker is visible, anchor the corresponding portal to it
        arMarkerRoots.forEach(({ root, dimIndex }) => {
          if (root.visible) {
            const p = portals[dimIndex];
            if (p && p.group.parent !== root) {
              scene.remove(p.group);
              p.group.position.set(0, 0.6, 0);
              p.group.scale.setScalar(0.8);
              root.add(p.group);
            }
          }
        });
      }

      renderer.render(scene, camera);
    };
    animate();

    // ── 8. Cleanup ────────────────────────────────────────────────────────────
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(arRetry);
      window.removeEventListener('deviceorientation', handleOrientation);
      window.removeEventListener('resize', onResize);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      renderer.dispose();
    };
  }, []);

  return (
    <div ref={containerRef} style={{ position: 'fixed', inset: 0, zIndex: 4 }}>
      {/* Camera feed — always visible as background */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          position: 'absolute', inset: 0,
          width: '100%', height: '100%',
          objectFit: 'cover', zIndex: 1,
        }}
      />
      {/* Three.js canvas — transparent, portals render here */}
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute', inset: 0,
          width: '100%', height: '100%',
          zIndex: 2,
        }}
      />
    </div>
  );
}
