import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';

export default function IntroScreen({ onStart }) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(ellipse at center, #1a0a2e 0%, #0a0510 50%, #000 100%)',
        overflow: 'hidden',
        zIndex: 10,
      }}
    >
      {/* Animated portal rings */}
      {[...Array(4)].map((_, i) => (
        <motion.div
          key={i}
          style={{
            position: 'absolute',
            width: `${200 + i * 80}px`,
            height: `${200 + i * 80}px`,
            borderRadius: '50%',
            border: `2px solid rgba(${120 + i * 30}, ${50 + i * 20}, ${200 - i * 20}, ${0.3 - i * 0.05})`,
            boxShadow: `0 0 ${20 + i * 10}px rgba(${120 + i * 30}, ${50 + i * 20}, ${200 - i * 20}, 0.15)`,
          }}
          animate={{
            rotate: [0, 360],
            scale: [1, 1.05, 1],
          }}
          transition={{
            rotate: { duration: 8 + i * 4, repeat: Infinity, ease: 'linear' },
            scale: { duration: 3 + i, repeat: Infinity, ease: 'easeInOut' },
          }}
        />
      ))}

      {/* Floating particles */}
      {[...Array(20)].map((_, i) => (
        <motion.div
          key={`p-${i}`}
          style={{
            position: 'absolute',
            width: `${2 + Math.random() * 4}px`,
            height: `${2 + Math.random() * 4}px`,
            borderRadius: '50%',
            background: ['#ff4500', '#7b68ee', '#00ff88', '#fff200', '#e91e8c'][i % 5],
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
          }}
          animate={{
            y: [0, -30, 0],
            opacity: [0.2, 0.8, 0.2],
            scale: [0.5, 1.2, 0.5],
          }}
          transition={{
            duration: 2 + Math.random() * 3,
            repeat: Infinity,
            delay: Math.random() * 2,
            ease: 'easeInOut',
          }}
        />
      ))}

      {/* Center portal glow */}
      <motion.div
        style={{
          position: 'absolute',
          width: '180px',
          height: '180px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(123,104,238,0.3) 0%, rgba(123,104,238,0) 70%)',
        }}
        animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0.8, 0.5] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Title */}
      <motion.div
        style={{ position: 'relative', zIndex: 2, textAlign: 'center', padding: '0 2rem' }}
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 0.3 }}
      >
        <motion.div
          style={{
            fontSize: '0.85rem',
            fontWeight: 600,
            letterSpacing: '0.3em',
            textTransform: 'uppercase',
            color: '#7b68ee',
            marginBottom: '0.75rem',
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          M&M&apos;s Presents
        </motion.div>

        <motion.h1
          style={{
            fontSize: 'clamp(2rem, 8vw, 3.5rem)',
            fontWeight: 800,
            lineHeight: 1.1,
            margin: '0 0 0.5rem',
            background: 'linear-gradient(135deg, #ff4500, #7b68ee, #00ff88)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
          }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.6 }}
        >
          Multiverse
          <br />
          Portal
        </motion.h1>

        <motion.p
          style={{
            fontSize: '0.95rem',
            color: 'rgba(255,255,255,0.6)',
            marginBottom: '1rem',
            maxWidth: '280px',
            marginLeft: 'auto',
            marginRight: 'auto',
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
        >
          Unlock parallel M&M worlds hidden between aisles
        </motion.p>

        <motion.div
          style={{
            fontSize: '0.8rem',
            color: 'rgba(0,255,136,0.8)',
            fontWeight: 600,
            marginBottom: '1.5rem',
            letterSpacing: '0.1em',
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ delay: 0.9, duration: 1.5, repeat: Infinity }}
        >
          Portal Code Accepted
        </motion.div>

        <motion.button
          onClick={onStart}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '1rem 2.5rem',
            fontSize: '1.1rem',
            fontWeight: 700,
            color: '#fff',
            background: 'linear-gradient(135deg, #7b68ee, #9b59b6)',
            border: 'none',
            borderRadius: '50px',
            cursor: 'pointer',
            boxShadow: '0 0 30px rgba(123,104,238,0.4), 0 4px 15px rgba(0,0,0,0.3)',
          }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.2 }}
          whileHover={{ scale: 1.05, boxShadow: '0 0 40px rgba(123,104,238,0.6)' }}
          whileTap={{ scale: 0.95 }}
        >
          <Sparkles size={20} />
          Enter the Multiverse
        </motion.button>
      </motion.div>

      {/* Bottom hint */}
      <motion.div
        style={{
          position: 'absolute',
          bottom: '2rem',
          fontSize: '0.75rem',
          color: 'rgba(255,255,255,0.3)',
          textAlign: 'center',
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5 }}
      >
        Move your phone to explore dimensions
      </motion.div>
    </div>
  );
}
