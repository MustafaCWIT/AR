import { motion, AnimatePresence } from 'framer-motion';
import { Zap, Target, ChevronRight } from 'lucide-react';

export default function HUD({
  score,
  phase,
  currentDimension,
  currentDimensionIndex,
  totalDimensions,
  capturedOrbs,
  alignedPortals,
  targetColor,
  targetColorName,
}) {
  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 20 }}>
      {/* Top bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          padding: '1rem 1.25rem',
        }}
      >
        {/* Score */}
        <motion.div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            background: 'rgba(0,0,0,0.5)',
            backdropFilter: 'blur(10px)',
            padding: '0.5rem 1rem',
            borderRadius: '20px',
            border: '1px solid rgba(255,255,255,0.1)',
          }}
          key={score}
          initial={{ scale: 1.2 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 400 }}
        >
          <Zap size={16} color="#fff200" />
          <span style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff' }}>
            {score.toLocaleString()}
          </span>
        </motion.div>

        {/* Dimension indicator */}
        {currentDimension && phase !== 'MULTIVERSE' && (
          <motion.div
            style={{
              background: 'rgba(0,0,0,0.5)',
              backdropFilter: 'blur(10px)',
              padding: '0.5rem 1rem',
              borderRadius: '20px',
              border: '1px solid rgba(255,255,255,0.1)',
              textAlign: 'right',
            }}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
              Dimension {currentDimensionIndex + 1}/{totalDimensions}
            </div>
            <div style={{ fontSize: '0.85rem', fontWeight: 600, color: currentDimension.portalGlow }}>
              {currentDimension.name}
            </div>
          </motion.div>
        )}
      </div>

      {/* Center crosshair for multiverse alignment */}
      {phase === 'MULTIVERSE' && (
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
          }}
        >
          <motion.div
            style={{
              width: '60px',
              height: '60px',
              border: '2px solid rgba(255,255,255,0.3)',
              borderRadius: '50%',
            }}
            animate={{ opacity: [0.3, 0.6, 0.3] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: '6px',
              height: '6px',
              background: 'rgba(255,255,255,0.5)',
              borderRadius: '50%',
            }}
          />
        </div>
      )}

      {/* Target color indicator for dimension phase */}
      <AnimatePresence>
        {phase === 'DIMENSION' && targetColor && (
          <motion.div
            style={{
              position: 'absolute',
              top: '5rem',
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              background: 'rgba(0,0,0,0.6)',
              backdropFilter: 'blur(10px)',
              padding: '0.6rem 1.2rem',
              borderRadius: '25px',
              border: `1px solid ${targetColor}40`,
            }}
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Target size={16} color={targetColor} />
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#fff' }}>
              Capture <span style={{ color: targetColor }}>{targetColorName}</span> Energy
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Capture viewfinder (dimension phase) */}
      {phase === 'DIMENSION' && (
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: '120px',
            height: '120px',
          }}
        >
          {/* Corner brackets */}
          {[
            { top: 0, left: 0, borderTop: '2px solid rgba(255,255,255,0.4)', borderLeft: '2px solid rgba(255,255,255,0.4)' },
            { top: 0, right: 0, borderTop: '2px solid rgba(255,255,255,0.4)', borderRight: '2px solid rgba(255,255,255,0.4)' },
            { bottom: 0, left: 0, borderBottom: '2px solid rgba(255,255,255,0.4)', borderLeft: '2px solid rgba(255,255,255,0.4)' },
            { bottom: 0, right: 0, borderBottom: '2px solid rgba(255,255,255,0.4)', borderRight: '2px solid rgba(255,255,255,0.4)' },
          ].map((style, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                width: '20px',
                height: '20px',
                ...style,
              }}
            />
          ))}
        </div>
      )}

      {/* Bottom progress bar */}
      {phase === 'DIMENSION' && currentDimension && (
        <motion.div
          style={{
            position: 'absolute',
            bottom: '2rem',
            left: '1.25rem',
            right: '1.25rem',
          }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {/* Orb collection progress */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              gap: '0.5rem',
              marginBottom: '0.75rem',
            }}
          >
            {Array.from({ length: currentDimension.orbCount }).map((_, i) => (
              <motion.div
                key={i}
                style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '50%',
                  background: capturedOrbs.includes(i)
                    ? currentDimension.colors[i % currentDimension.colors.length]
                    : 'rgba(255,255,255,0.15)',
                  border: `1px solid ${
                    capturedOrbs.includes(i)
                      ? currentDimension.colors[i % currentDimension.colors.length]
                      : 'rgba(255,255,255,0.2)'
                  }`,
                  boxShadow: capturedOrbs.includes(i)
                    ? `0 0 8px ${currentDimension.colors[i % currentDimension.colors.length]}80`
                    : 'none',
                }}
                animate={capturedOrbs.includes(i) ? { scale: [1.3, 1] } : {}}
              />
            ))}
          </div>

          {/* Complete button (when all captured) */}
          {capturedOrbs.length >= currentDimension.orbCount && (
            <motion.div
              style={{
                textAlign: 'center',
                fontSize: '0.85rem',
                color: '#00ff88',
                fontWeight: 600,
              }}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              <ChevronRight size={14} style={{ display: 'inline', verticalAlign: 'middle' }} />
              {' '}Dimension Complete — Tap to continue
            </motion.div>
          )}
        </motion.div>
      )}

      {/* Multiverse alignment progress */}
      {phase === 'MULTIVERSE' && (
        <motion.div
          style={{
            position: 'absolute',
            bottom: '2rem',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(0,0,0,0.5)',
            backdropFilter: 'blur(10px)',
            padding: '0.6rem 1.5rem',
            borderRadius: '20px',
            border: '1px solid rgba(255,255,255,0.1)',
            fontSize: '0.8rem',
            color: 'rgba(255,255,255,0.7)',
            whiteSpace: 'nowrap',
          }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          Move phone to align portals — {alignedPortals.length}/3 locked
        </motion.div>
      )}
    </div>
  );
}
