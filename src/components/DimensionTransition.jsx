import { motion } from 'framer-motion';

export default function DimensionTransition({ dimension }) {
  if (!dimension) return null;

  return (
    <motion.div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 30,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Expanding portal ring */}
      <motion.div
        style={{
          position: 'absolute',
          width: '100px',
          height: '100px',
          borderRadius: '50%',
          border: `3px solid ${dimension.portalGlow}`,
          boxShadow: `0 0 40px ${dimension.portalGlow}60, inset 0 0 40px ${dimension.portalGlow}30`,
        }}
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{
          scale: [0.5, 15],
          opacity: [1, 0],
        }}
        transition={{ duration: 1.5, ease: 'easeIn' }}
      />

      {/* Background fill */}
      <motion.div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(circle, ${dimension.background.secondary}, ${dimension.background.primary})`,
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0, 1] }}
        transition={{ duration: 1.5, times: [0, 0.4, 1] }}
      />

      {/* Dimension name */}
      <motion.div
        style={{
          position: 'relative',
          zIndex: 2,
          textAlign: 'center',
        }}
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: [0, 0, 1, 1, 0], scale: [0.5, 0.5, 1, 1, 1.1] }}
        transition={{ duration: 1.5, times: [0, 0.3, 0.5, 0.8, 1] }}
      >
        <div
          style={{
            fontSize: '0.75rem',
            letterSpacing: '0.3em',
            textTransform: 'uppercase',
            color: dimension.portalGlow,
            marginBottom: '0.5rem',
          }}
        >
          Entering Dimension
        </div>
        <div
          style={{
            fontSize: 'clamp(1.8rem, 7vw, 3rem)',
            fontWeight: 800,
            color: '#fff',
            textShadow: `0 0 30px ${dimension.portalGlow}60`,
          }}
        >
          {dimension.name}
        </div>
      </motion.div>

      {/* Speed lines */}
      {[...Array(12)].map((_, i) => {
        const angle = (i / 12) * 360;
        return (
          <motion.div
            key={i}
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              width: '2px',
              height: '100px',
              background: `linear-gradient(to bottom, transparent, ${dimension.portalGlow}40)`,
              transformOrigin: 'top center',
              transform: `rotate(${angle}deg)`,
            }}
            initial={{ scaleY: 0, opacity: 0 }}
            animate={{ scaleY: [0, 3, 0], opacity: [0, 0.6, 0] }}
            transition={{ duration: 1.2, delay: 0.2 + i * 0.03, ease: 'easeOut' }}
          />
        );
      })}
    </motion.div>
  );
}
