import { useRef, useMemo, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useLocation } from 'react-router-dom';
import * as THREE from 'three';

const PALETTES = {
  '/': { // Luminous Ice Cyan & Periwinkle Silk
    base: new THREE.Color(0.28, 0.72, 0.98),
    accent: new THREE.Color(0.45, 0.92, 1.0),
    highlight: new THREE.Color(0.64, 0.56, 0.98)
  },
  '/photography': { // Sunlit Coral, Golden Amber & Warm Rose
    base: new THREE.Color(0.96, 0.54, 0.34),
    accent: new THREE.Color(0.99, 0.74, 0.36),
    highlight: new THREE.Color(0.94, 0.46, 0.52)
  },
  '/photography/gallery': { // Exhibition Warm Amber, Peach Quartz & Rose Silk
    base: new THREE.Color(0.95, 0.56, 0.38),
    accent: new THREE.Color(0.99, 0.76, 0.44),
    highlight: new THREE.Color(0.92, 0.48, 0.62)
  },
  '/marketing': { // Radiant Mint, Digital Aqua & Citrus
    base: new THREE.Color(0.24, 0.84, 0.58),
    accent: new THREE.Color(0.26, 0.94, 0.88),
    highlight: new THREE.Color(0.64, 0.95, 0.38)
  },
  '/portfolio': { // Luminous Gallery Iris & Silk Lilac
    base: new THREE.Color(0.58, 0.44, 0.94),
    accent: new THREE.Color(0.72, 0.54, 0.98),
    highlight: new THREE.Color(0.82, 0.82, 0.96)
  },
  '/weddings': { // Ethereal Romantic
    base: new THREE.Color(0.85, 0.65, 0.7),
    accent: new THREE.Color(0.95, 0.85, 0.65),
    highlight: new THREE.Color(1.0, 0.95, 0.95)
  },
  '/development': { // Electric Sky Cobalt & Glacial Cyan
    base: new THREE.Color(0.34, 0.62, 0.99),
    accent: new THREE.Color(0.28, 0.88, 0.99),
    highlight: new THREE.Color(0.62, 0.52, 0.98)
  }
};

const vertexShader = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = `
  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uLoadingPulse;
  uniform float uReveal;
  
  uniform vec3 uColorBase;
  uniform vec3 uColorAccent;
  uniform vec3 uColorHighlight;
  
  varying vec2 vUv;

  const float waveWidthFactor = 1.5;

  // We return the raw intensity here, so we can colorize it later
  float calcSine(
    vec2 uv,
    float speed,
    float frequency,
    float amplitude,
    float phaseShift,
    float verticalOffset,
    float lineWidth,
    float sharpness,
    bool invertFalloff
  ) {
    // Mouse influence: slightly pinch/bend the wave near the mouse cursor
    float mouseDist = distance(uv, uMouse);
    float mouseInfluence = smoothstep(0.4, 0.0, mouseDist) * 0.08;

    // Compute wave position
    float angle = uTime * speed * frequency * -1.0 + (phaseShift + uv.x) * 2.0;
    
    // Apply mouse influence to the amplitude, and use uReveal to slide down on load
    float revealOffset = (1.0 - uReveal) * 2.5; 
    float waveY = sin(angle) * (amplitude + mouseInfluence) + verticalOffset + revealOffset;
    
    // Calculate distance and delta for the asymmetric XMB glow falloff
    float deltaY = waveY - uv.y;
    float distanceVal = abs(deltaY);

    // Amplify falloff on one side to give it a sharp edge and a glowing tail
    if (invertFalloff) {
      if (deltaY > 0.0) {
        distanceVal = distanceVal * 4.0;
      }
    } else {
      if (deltaY < 0.0) {
        distanceVal = distanceVal * 4.0;
      }
    }

    float smoothVal = smoothstep(lineWidth * waveWidthFactor, 0.0, distanceVal);
    float scaleVal  = pow(smoothVal, sharpness);

    return scaleVal;
  }

  void main() {
    vec2 uv = vUv;

    float intensity = 0.0;
    
    intensity += calcSine(uv, 0.2, 0.20, 0.2, 0.0, 0.5, 0.1, 15.0, false) * 0.9;
    intensity += calcSine(uv, 0.4, 0.40, 0.15, 0.0, 0.5, 0.1, 17.0, false) * 0.8;
    intensity += calcSine(uv, 0.3, 0.60, 0.15, 0.0, 0.5, 0.05, 23.0, false) * 0.7;
    
    intensity += calcSine(uv, 0.1, 0.26, 0.07, 0.0, 0.3, 0.1, 17.0, true) * 1.0;
    intensity += calcSine(uv, 0.3, 0.36, 0.07, 0.0, 0.3, 0.1, 17.0, true) * 0.9;
    intensity += calcSine(uv, 0.5, 0.46, 0.07, 0.0, 0.3, 0.05, 23.0, true) * 0.8;
    intensity += calcSine(uv, 0.2, 0.58, 0.05, 0.0, 0.3, 0.2, 15.0, true) * 1.0;

    // Light glow beating effect while loading
    float glowPulse = 1.0 + (sin(uTime * 6.0) * 0.4 * uLoadingPulse);
    intensity *= glowPulse;

    // Dynamic cold color shift logic
    float colorShift = sin(uTime * 0.15 + uv.x * 2.0) * 0.5 + 0.5;
    vec3 waveColor = mix(uColorBase, uColorAccent, colorShift);
    
    // Add subtle highlight hues shifting at a different rate
    float highlightShift = cos(uTime * 0.1) * 0.5 + 0.5;
    waveColor = mix(waveColor, uColorHighlight, highlightShift * 0.5); 
    
    // The background color of the site is light (#f0f0f0 or white)
    vec3 bgColor = vec3(0.96, 0.96, 0.96); // Soft white/grey
    
    // Full-alpha luminous wave blend over #f5f5f5 canvas
    float alpha = clamp(intensity, 0.0, 1.0);
    
    vec3 finalColor = mix(bgColor, waveColor, alpha);

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

const WaveMaterial = ({ isAppLoading, onRevealComplete }) => {
  const materialRef = useRef();
  const hasRevealed = useRef(false);
  const location = useLocation();
  const speedBurst = useRef(1.0);
  const accumulatedTime = useRef(0);
  const targetMouse = useRef(new THREE.Vector2(0.5, 0.5));
  const lastCssSync = useRef(0);
  const lastRgbKey = useRef('');
  const previewRouteRef = useRef(null);
  const blendBaseRef = useRef(new THREE.Color());
  const blendAccentRef = useRef(new THREE.Color());
  const blendHighlightRef = useRef(new THREE.Color());

  // Define uniforms
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) }, // Start at center
      uLoadingPulse: { value: 1.0 }, // Starts pulsing
      uReveal: { value: 0.0 }, // Starts hidden for transition
      uColorBase: { value: PALETTES['/'].base.clone() },
      uColorAccent: { value: PALETTES['/'].accent.clone() },
      uColorHighlight: { value: PALETTES['/'].highlight.clone() },
    }),
    []
  );

  const scrollY = useRef(0);
  const targetScrollY = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      targetScrollY.current = window.scrollY;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Trigger speed burst on route changes and reset any hover preview
  useEffect(() => {
    speedBurst.current = 15.0;
    previewRouteRef.current = null;
  }, [location.pathname]);

  // Listen for Landing pill hover-tint preview events (zero React re-renders)
  useEffect(() => {
    const handlePreview = (event) => {
      previewRouteRef.current = event.detail?.route || null;
    };
    window.addEventListener('efecto:wave-preview', handlePreview);
    return () => window.removeEventListener('efecto:wave-preview', handlePreview);
  }, []);

  useFrame((state, delta) => {
    if (materialRef.current) {
      const dt = Math.min(delta, 0.1);

      // Smoothly decay the speed burst back to normal
      if (speedBurst.current > 1.001) {
        speedBurst.current += (1.0 - speedBurst.current) * 0.08;
      }

      // Calculate accumulated time respecting the speed burst
      accumulatedTime.current += (dt * speedBurst.current);

      // Smooth scroll interpolation
      scrollY.current += (targetScrollY.current - scrollY.current) * 0.1;
      
      // Combine accumulated time with scroll parallax
      const time = accumulatedTime.current + (scrollY.current * 0.003);
      materialRef.current.uniforms.uTime.value = time;
      
      // Cinematic slide down reveal animation
      const currentReveal = materialRef.current.uniforms.uReveal.value;
      if (currentReveal < 0.999) {
        materialRef.current.uniforms.uReveal.value += (1.0 - currentReveal) * 0.025;
      }
      
      // Loading glow beating animation
      const targetPulse = isAppLoading ? 1.0 : 0.0;
      materialRef.current.uniforms.uLoadingPulse.value += (targetPulse - materialRef.current.uniforms.uLoadingPulse.value) * 0.05;
      
      // Trigger site reveal once loading is done and pulse settles
      if (!isAppLoading && materialRef.current.uniforms.uLoadingPulse.value < 0.01 && !hasRevealed.current) {
        hasRevealed.current = true;
        if (onRevealComplete) onRevealComplete();
      }
      
      // Smoothly interpolate shader colors towards the target palette (with optional Landing hover preview blend)
      const basePalette = PALETTES[location.pathname] || PALETTES['/'];
      const previewPalette = location.pathname === '/' && previewRouteRef.current
        ? PALETTES[previewRouteRef.current]
        : null;

      if (previewPalette) {
        blendBaseRef.current.copy(basePalette.base).lerp(previewPalette.base, 0.72);
        blendAccentRef.current.copy(basePalette.accent).lerp(previewPalette.accent, 0.72);
        blendHighlightRef.current.copy(basePalette.highlight).lerp(previewPalette.highlight, 0.72);
        materialRef.current.uniforms.uColorBase.value.lerp(blendBaseRef.current, 0.055);
        materialRef.current.uniforms.uColorAccent.value.lerp(blendAccentRef.current, 0.055);
        materialRef.current.uniforms.uColorHighlight.value.lerp(blendHighlightRef.current, 0.055);
      } else {
        materialRef.current.uniforms.uColorBase.value.lerp(basePalette.base, 0.035);
        materialRef.current.uniforms.uColorAccent.value.lerp(basePalette.accent, 0.035);
        materialRef.current.uniforms.uColorHighlight.value.lerp(basePalette.highlight, 0.035);
      }

      // Throttle CSS variable sync (~8Hz) and skip redundant writes to avoid 60fps :root style invalidation
      const now = state.clock.elapsedTime;
      if (now - lastCssSync.current >= 0.12) {
        lastCssSync.current = now;

        const colorShift = Math.sin(time * 0.15 + 1.0) * 0.5 + 0.5;
        const highlightShift = Math.cos(time * 0.1) * 0.5 + 0.5;
        const mixFactor = highlightShift * 0.5;
        
        const b = materialRef.current.uniforms.uColorBase.value;
        const a = materialRef.current.uniforms.uColorAccent.value;
        const h = materialRef.current.uniforms.uColorHighlight.value;

        let r = b.r * (1 - colorShift) + a.r * colorShift;
        let g = b.g * (1 - colorShift) + a.g * colorShift;
        let blue = b.b * (1 - colorShift) + a.b * colorShift;
        
        const rInt = Math.round((r * (1 - mixFactor) + h.r * mixFactor) * 255);
        const gInt = Math.round((g * (1 - mixFactor) + h.g * mixFactor) * 255);
        const bInt = Math.round((blue * (1 - mixFactor) + h.b * mixFactor) * 255);
        const rgbKey = `${rInt},${gInt},${bInt}`;

        if (rgbKey !== lastRgbKey.current) {
          lastRgbKey.current = rgbKey;
          const darkRgb = `${Math.round(rInt * 0.62)},${Math.round(gInt * 0.62)},${Math.round(bInt * 0.62)}`;
          const rootStyle = document.documentElement.style;
          rootStyle.setProperty('--dynamic-accent', `rgb(${rgbKey})`);
          rootStyle.setProperty('--dynamic-accent-deep', `rgb(${darkRgb})`);
          rootStyle.setProperty('--dynamic-glow', `rgba(${rgbKey}, 0.2)`);
          rootStyle.setProperty('--dynamic-glow-strong', `rgba(${rgbKey}, 0.35)`);
          rootStyle.setProperty('--dynamic-glow-dark', `rgba(${rgbKey}, 0.4)`);
        }
      }
      
      // Reuse pre-allocated Vector2 to avoid per-frame GC churn
      targetMouse.current.set(
        state.pointer.x * 0.5 + 0.5,
        state.pointer.y * 0.5 + 0.5
      );
      
      // Smooth interpolation for the mouse tracking
      materialRef.current.uniforms.uMouse.value.lerp(targetMouse.current, 0.05);
    }
  });

  return (
    <shaderMaterial
      ref={materialRef}
      vertexShader={vertexShader}
      fragmentShader={fragmentShader}
      uniforms={uniforms}
      transparent={false}
    />
  );
};

// A helper component to perfectly size the plane to the viewport without recreating geometry on resize
const ViewportPlane = ({ isAppLoading, onRevealComplete }) => {
  const { viewport } = useThree();
  return (
    <mesh scale={[viewport.width * 1.04, viewport.height * 1.04, 1]}>
      <planeGeometry args={[1, 1]} />
      <WaveMaterial isAppLoading={isAppLoading} onRevealComplete={onRevealComplete} />
    </mesh>
  );
};

const WaveBackground = ({ isAppLoading, onRevealComplete }) => {
  return (
    <div style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 0 }}>
      <Canvas 
        camera={{ position: [0, 0, 1] }} 
        dpr={[1, 1.25]}
        resize={{ scroll: false, debounce: { scroll: 50, resize: 120 } }}
        style={{ width: '100%', height: '100%', display: 'block' }}
        gl={{ powerPreference: 'high-performance', antialias: false, alpha: false, depth: false, stencil: false }}
      >
        <ViewportPlane isAppLoading={isAppLoading} onRevealComplete={onRevealComplete} />
      </Canvas>
    </div>
  );
};

export default WaveBackground;
