import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Trophy, Star, RotateCcw } from 'lucide-react';
import confetti from 'canvas-confetti';
import { MM_COLORS } from '../utils/constants';

export default function ScoreScreen({ score, dimensionScores, onRestart }) {
  useEffect(() => {
    // Celebration confetti burst
    const colors = Object.values(MM_COLORS);
    const fire = (opts) => {
      confetti({
        ...opts,
        colors,
        disableForReducedMotion: true,
      });
    };

    fire({ particleCount: 60, spread: 70, origin: { x: 0.3, y: 0.5 } });
    setTimeout(() => fire({ particleCount: 60, spread: 70, origin: { x: 0.7, y: 0.5 } }), 300);
    setTimeout(() => fire({ particleCount: 80, spread: 100, origin: { x: 0.5, y: 0.4 } }), 600);
  }, []);

  const rating = score >= 2500 ? 3 : score >= 1500 ? 2 : 1;

  return (
    <motion.div
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(ellipse at center, #1a0a2e 0%, #0a0510 50%, #000 100%)',
        zIndex: 40,
        padding: '2rem',
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      {/* Trophy */}
      <motion.div
        initial={{ scale: 0, rotate: -30 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 200, delay: 0.3 }}
      >
        <Trophy size={64} color="#fff200" strokeWidth={1.5} />
      </motion.div>

      {/* Title */}
      <motion.div
        style={{
          fontSize: '0.8rem',
          letterSpacing: '0.3em',
          textTransform: 'uppercase',
          color: '#7b68ee',
          marginTop: '1.5rem',
          marginBottom: '0.5rem',
        }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        Multiverse Explored
      </motion.div>

      {/* Total score */}
      <motion.div
        style={{
          fontSize: 'clamp(3rem, 12vw, 5rem)',
          fontWeight: 900,
          background: 'linear-gradient(135deg, #fff200, #ff4500, #7b68ee)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
          lineHeight: 1,
        }}
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 150, delay: 0.6 }}
      >
        {score.toLocaleString()}
      </motion.div>

      <motion.div
        style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.5)', marginBottom: '1.5rem' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
      >
        Total Energy Points
      </motion.div>

      {/* Star rating */}
      <motion.div
        style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
      >
        {[1, 2, 3].map((i) => (
          <motion.div
            key={i}
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 200, delay: 1 + i * 0.2 }}
          >
            <Star
              size={32}
              fill={i <= rating ? '#fff200' : 'transparent'}
              color={i <= rating ? '#fff200' : 'rgba(255,255,255,0.2)'}
              strokeWidth={1.5}
            />
          </motion.div>
        ))}
      </motion.div>

      {/* Dimension breakdown */}
      <motion.div
        style={{
          width: '100%',
          maxWidth: '300px',
          marginBottom: '2rem',
        }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.5 }}
      >
        {dimensionScores.map((ds, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '0.6rem 0',
              borderBottom: '1px solid rgba(255,255,255,0.08)',
              fontSize: '0.85rem',
            }}
          >
            <span style={{ color: 'rgba(255,255,255,0.7)' }}>{ds.dimension}</span>
            <span style={{ color: '#fff', fontWeight: 600 }}>+{ds.score}</span>
          </div>
        ))}
      </motion.div>

      {/* Restart button */}
      <motion.button
        onClick={onRestart}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.9rem 2rem',
          fontSize: '1rem',
          fontWeight: 600,
          color: '#fff',
          background: 'rgba(255,255,255,0.1)',
          border: '1px solid rgba(255,255,255,0.2)',
          borderRadius: '50px',
          cursor: 'pointer',
          backdropFilter: 'blur(10px)',
        }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.8 }}
        whileHover={{ background: 'rgba(255,255,255,0.15)', borderColor: 'rgba(255,255,255,0.4)' }}
        whileTap={{ scale: 0.95 }}
      >
        <RotateCcw size={18} />
        Explore Again
      </motion.button>
    </motion.div>
  );
}
