import { useState, useEffect, useCallback, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { motion, AnimatePresence } from 'framer-motion';
import Portal from './Portal';
import dimensions from '../config/dimensions';
import { THRESHOLDS, TIMING } from '../utils/constants';

function PortalScene({ orientation, alignedPortals, onAlignPortal, onEnterDimension }) {
  const alignTimers = useRef({});

  // Check alignment for each portal
  useEffect(() => {
    dimensions.forEach((dim, index) => {
      if (alignedPortals.includes(index)) return;

      // Calculate where portal would be with current orientation
      const portalX = dim.portalPosition[0] + orientation.x * 3;
      const portalY = dim.portalPosition[1] + orientation.y * 2;
      const distance = Math.sqrt(portalX * portalX + portalY * portalY);
      const normalized = distance / 5; // normalize to 0-1 range

      if (normalized < THRESHOLDS.ALIGN_RADIUS) {
        // Portal is aligned — start timer
        if (!alignTimers.current[index]) {
          alignTimers.current[index] = setTimeout(() => {
            onAlignPortal(index);
            alignTimers.current[index] = null;
          }, TIMING.ALIGN_LOCK);
        }
      } else {
        // Not aligned — clear timer
        if (alignTimers.current[index]) {
          clearTimeout(alignTimers.current[index]);
          alignTimers.current[index] = null;
        }
      }
    });
  }, [orientation, alignedPortals, onAlignPortal]);

  return (
    <>
      <ambientLight intensity={0.3} />
      <pointLight position={[0, 0, 5]} intensity={1} />

      {dimensions.map((dim, index) => {
        const isLocked = alignedPortals.includes(index);
        const portalX = dim.portalPosition[0] + orientation.x * 3;
        const portalY = dim.portalPosition[1] + orientation.y * 2;
        const distance = Math.sqrt(portalX * portalX + portalY * portalY);
        const isAligned = distance / 5 < THRESHOLDS.ALIGN_RADIUS;

        return (
          <Portal
            key={dim.id}
            dimension={dim}
            isAligned={isAligned}
            isLocked={isLocked}
            offset={orientation}
          />
        );
      })}
    </>
  );
}

export default function MultiverseView({
  orientation,
  alignedPortals,
  onAlignPortal,
  onEnterDimension,
}) {
  const [showPrompt, setShowPrompt] = useState(false);
  const allAligned = alignedPortals.length >= dimensions.length;

  useEffect(() => {
    if (allAligned) {
      const timer = setTimeout(() => setShowPrompt(true), 800);
      return () => clearTimeout(timer);
    }
  }, [allAligned]);

  const handleSelectDimension = useCallback(
    (index) => {
      onEnterDimension(index);
    },
    [onEnterDimension]
  );

  return (
    <>
      <div style={{ position: 'fixed', inset: 0, zIndex: 5 }}>
        <Canvas
          camera={{ position: [0, 0, 5], fov: 60 }}
          style={{ background: 'transparent' }}
          gl={{ alpha: true }}
        >
          <PortalScene
            orientation={orientation}
            alignedPortals={alignedPortals}
            onAlignPortal={onAlignPortal}
            onEnterDimension={onEnterDimension}
          />
        </Canvas>
      </div>

      {/* Dimension selection overlay */}
      <AnimatePresence>
        {showPrompt && (
          <motion.div
            style={{
              position: 'fixed',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 15,
              background: 'rgba(0,0,0,0.4)',
              backdropFilter: 'blur(5px)',
              padding: '1rem',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              style={{
                fontSize: '1.2rem',
                fontWeight: 700,
                color: '#fff',
                marginBottom: '0.5rem',
                textAlign: 'center',
              }}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              Portals Aligned
            </motion.div>
            <motion.div
              style={{
                fontSize: '0.85rem',
                color: 'rgba(255,255,255,0.6)',
                marginBottom: '2rem',
                textAlign: 'center',
              }}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              Choose a dimension to enter
            </motion.div>

            {dimensions.map((dim, index) => (
              <motion.button
                key={dim.id}
                onClick={() => handleSelectDimension(index)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1rem',
                  width: '100%',
                  maxWidth: '320px',
                  padding: '1rem 1.25rem',
                  marginBottom: '0.75rem',
                  background: 'rgba(0,0,0,0.6)',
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
                whileHover={{
                  borderColor: dim.portalGlow,
                  boxShadow: `0 0 20px ${dim.portalGlow}30`,
                }}
                whileTap={{ scale: 0.97 }}
              >
                {/* Color dots */}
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
                  <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)' }}>
                    {dim.subtitle}
                  </div>
                </div>
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
