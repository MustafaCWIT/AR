import { motion } from 'framer-motion';

export default function CaptureRing({ progress, color, isActive }) {
  if (!isActive || progress <= 0) return null;

  const radius = 55;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <div
      style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 25,
        pointerEvents: 'none',
      }}
    >
      <motion.svg
        style={{ width: 'clamp(100px, 35vmin, 160px)', height: 'clamp(100px, 35vmin, 160px)' }}
        viewBox="0 0 140 140"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.8, opacity: 0 }}
      >
        {/* Background ring */}
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.15)"
          strokeWidth="4"
        />
        {/* Progress ring */}
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 70 70)"
          style={{
            filter: `drop-shadow(0 0 6px ${color})`,
            transition: 'stroke-dashoffset 0.1s linear',
          }}
        />
        {/* Center percentage */}
        <text
          x="70"
          y="70"
          textAnchor="middle"
          dominantBaseline="central"
          fill="#fff"
          fontSize="14"
          fontWeight="700"
          style={{ fontFamily: 'system-ui' }}
        >
          {Math.round(progress * 100)}%
        </text>
      </motion.svg>

      {/* Scanning text */}
      <motion.div
        style={{
          textAlign: 'center',
          marginTop: '0.5rem',
          fontSize: 'clamp(0.6rem, 2vmin, 0.8rem)',
          fontWeight: 600,
          color: color,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
        }}
        animate={{ opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 0.8, repeat: Infinity }}
      >
        Capturing Energy
      </motion.div>
    </div>
  );
}
