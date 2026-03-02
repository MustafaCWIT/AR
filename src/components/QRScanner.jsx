import { useEffect, useRef, useState, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { motion, AnimatePresence } from 'framer-motion';
import { ScanLine, Zap, AlertCircle } from 'lucide-react';

// Valid QR code patterns for M&M Multiverse campaign
// The QR code should contain one of these values
const VALID_CODES = [
  'MM-MULTIVERSE-2026',
  'MM-PORTAL-ACTIVATE',
  'mms-ar-experience',
];

function isValidCode(text) {
  const normalized = text.trim().toLowerCase();
  return VALID_CODES.some((code) => normalized.includes(code.toLowerCase()));
}

export default function QRScanner({ onScanned }) {
  const scannerRef = useRef(null);
  const html5QrRef = useRef(null);
  const [isScanning, setIsScanning] = useState(false);
  const [detected, setDetected] = useState(false);
  const [error, setError] = useState(null);
  const [invalidCode, setInvalidCode] = useState(false);
  const invalidTimerRef = useRef(null);

  const startScanner = useCallback(async () => {
    if (html5QrRef.current || detected) return;

    try {
      // Explicitly request camera permission first — this triggers the
      // browser's native permission prompt on mobile
      const testStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      // Stop the test stream immediately — html5-qrcode will start its own
      testStream.getTracks().forEach((track) => track.stop());

      const scanner = new Html5Qrcode('qr-reader');
      html5QrRef.current = scanner;

      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 220, height: 220 },
          disableFlip: false,
        },
        (decodedText) => {
          // Validate the scanned QR code
          if (!isValidCode(decodedText)) {
            // Show invalid code message briefly
            setInvalidCode(true);
            if (invalidTimerRef.current) clearTimeout(invalidTimerRef.current);
            invalidTimerRef.current = setTimeout(() => setInvalidCode(false), 2500);
            return; // Keep scanning
          }

          // Valid M&M code detected
          setDetected(true);
          setInvalidCode(false);

          // Stop scanner
          scanner.stop().catch(() => {});
          html5QrRef.current = null;

          // Brief delay for the "detected" animation, then proceed
          setTimeout(() => {
            onScanned(decodedText);
          }, 1800);
        },
        () => {
          // Scan failure (no QR found in frame) — this fires continuously, ignore
        }
      );

      setIsScanning(true);
      setError(null);
    } catch (err) {
      console.warn('QR Scanner error:', err);
      if (err.name === 'NotAllowedError') {
        setError('Camera permission denied — please allow camera access and reload');
      } else if (err.name === 'NotFoundError') {
        setError('No camera found on this device');
      } else if (err.name === 'NotReadableError') {
        setError('Camera is in use by another app');
      } else if (window.location.protocol === 'http:' && window.location.hostname !== 'localhost') {
        setError('HTTPS required — camera blocked on insecure connection');
      } else {
        setError('Camera access needed to scan');
      }
    }
  }, [onScanned, detected]);

  // Start scanning on mount
  useEffect(() => {
    const timer = setTimeout(startScanner, 500);
    return () => {
      clearTimeout(timer);
      if (invalidTimerRef.current) clearTimeout(invalidTimerRef.current);
      if (html5QrRef.current) {
        html5QrRef.current.stop().catch(() => {});
        html5QrRef.current = null;
      }
    };
  }, [startScanner]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: '#000',
        zIndex: 10,
        overflow: 'hidden',
      }}
    >
      {/* Camera feed from html5-qrcode */}
      <div
        id="qr-reader"
        ref={scannerRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          zIndex: 1,
        }}
      />

      {/* Dark overlay with box-shadow cutout — single element, no calc issues */}
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: '240px',
          height: '240px',
          transform: 'translate(-50%, -50%)',
          boxShadow: '0 0 0 9999px rgba(0,0,0,0.7)',
          zIndex: 2,
          pointerEvents: 'none',
        }}
      />

      {/* Scanning frame — absolutely centered */}
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 3,
          width: '240px',
          height: '240px',
          pointerEvents: 'none',
        }}
      >
        {/* Corner brackets */}
        {[
          { top: 0, left: 0, borderTop: `3px solid ${detected ? '#00ff88' : '#7b68ee'}`, borderLeft: `3px solid ${detected ? '#00ff88' : '#7b68ee'}` },
          { top: 0, right: 0, borderTop: `3px solid ${detected ? '#00ff88' : '#7b68ee'}`, borderRight: `3px solid ${detected ? '#00ff88' : '#7b68ee'}` },
          { bottom: 0, left: 0, borderBottom: `3px solid ${detected ? '#00ff88' : '#7b68ee'}`, borderLeft: `3px solid ${detected ? '#00ff88' : '#7b68ee'}` },
          { bottom: 0, right: 0, borderBottom: `3px solid ${detected ? '#00ff88' : '#7b68ee'}`, borderRight: `3px solid ${detected ? '#00ff88' : '#7b68ee'}` },
        ].map((style, i) => (
          <motion.div
            key={i}
            style={{
              position: 'absolute',
              width: '36px',
              height: '36px',
              ...style,
            }}
            animate={detected ? { scale: [1, 1.1, 1] } : {}}
            transition={{ duration: 0.3 }}
          />
        ))}

        {/* Scanning line animation */}
        {!detected && isScanning && (
          <motion.div
            style={{
              position: 'absolute',
              left: '10%',
              right: '10%',
              height: '2px',
              background: 'linear-gradient(90deg, transparent, #7b68ee, transparent)',
              boxShadow: '0 0 8px #7b68ee',
            }}
            animate={{ top: ['10%', '90%', '10%'] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}
      </div>

      {/* Text content — positioned below the scanning frame */}
      <div
        style={{
          position: 'absolute',
          top: 'calc(50% + 140px)',
          left: 0,
          right: 0,
          zIndex: 3,
          textAlign: 'center',
          padding: '0 2rem',
        }}
      >
        <AnimatePresence mode="wait">
          {!detected ? (
            <motion.div
              key="scanning"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              {/* Header */}
              <div
                style={{
                  fontSize: '0.7rem',
                  letterSpacing: '0.3em',
                  textTransform: 'uppercase',
                  color: '#7b68ee',
                  marginBottom: '0.5rem',
                  fontWeight: 600,
                }}
              >
                M&M&apos;s Multiverse
              </div>
              <div
                style={{
                  fontSize: '1.1rem',
                  fontWeight: 700,
                  color: '#fff',
                  marginBottom: '0.4rem',
                }}
              >
                Scan the Portal Code
              </div>
              <div
                style={{
                  fontSize: '0.8rem',
                  color: 'rgba(255,255,255,0.5)',
                  maxWidth: '260px',
                  margin: '0 auto',
                }}
              >
                Point your camera at the M&M&apos;s QR code to unlock hidden dimensions
              </div>

              {/* Scanning indicator */}
              {isScanning && (
                <motion.div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    marginTop: '1rem',
                    padding: '0.4rem 1rem',
                    background: 'rgba(123,104,238,0.15)',
                    borderRadius: '20px',
                    border: '1px solid rgba(123,104,238,0.3)',
                    fontSize: '0.75rem',
                    color: '#7b68ee',
                  }}
                  animate={{ opacity: [0.5, 1, 0.5] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                >
                  <ScanLine size={14} />
                  Scanning...
                </motion.div>
              )}

              {error && (
                <div
                  style={{
                    marginTop: '1rem',
                    fontSize: '0.8rem',
                    color: '#ff6b6b',
                  }}
                >
                  {error}
                </div>
              )}

              {/* Invalid QR code warning */}
              <AnimatePresence>
                {invalidCode && (
                  <motion.div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      marginTop: '1rem',
                      padding: '0.5rem 1rem',
                      background: 'rgba(255,75,75,0.15)',
                      borderRadius: '20px',
                      border: '1px solid rgba(255,75,75,0.3)',
                      fontSize: '0.75rem',
                      color: '#ff6b6b',
                    }}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                  >
                    <AlertCircle size={14} />
                    Not an M&M&apos;s portal code — try again
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Dev/testing skip button */}
              <motion.button
                onClick={() => {
                  setDetected(true);
                  if (html5QrRef.current) {
                    html5QrRef.current.stop().catch(() => {});
                    html5QrRef.current = null;
                  }
                  setTimeout(() => onScanned('MM-MULTIVERSE-2026'), 1800);
                }}
                style={{
                  display: 'block',
                  margin: '2rem auto 0',
                  padding: '0.5rem 1.2rem',
                  fontSize: '0.7rem',
                  color: 'rgba(255,255,255,0.3)',
                  background: 'transparent',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '20px',
                  cursor: 'pointer',
                  pointerEvents: 'auto',
                }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 3 }}
                whileTap={{ scale: 0.95, borderColor: 'rgba(255,255,255,0.3)' }}
              >
                Skip — Enter without QR
              </motion.button>
            </motion.div>
          ) : (
            <motion.div
              key="detected"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 200 }}
            >
              <motion.div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.6rem 1.5rem',
                  background: 'rgba(0,255,136,0.15)',
                  borderRadius: '25px',
                  border: '1px solid rgba(0,255,136,0.4)',
                  marginBottom: '0.75rem',
                }}
                animate={{ boxShadow: ['0 0 0px rgba(0,255,136,0)', '0 0 30px rgba(0,255,136,0.3)', '0 0 0px rgba(0,255,136,0)'] }}
                transition={{ duration: 1, repeat: Infinity }}
              >
                <Zap size={16} color="#00ff88" />
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#00ff88' }}>
                  Portal Detected
                </span>
              </motion.div>
              <div
                style={{
                  fontSize: '1rem',
                  fontWeight: 600,
                  color: '#fff',
                }}
              >
                Opening Multiverse...
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Detected: expanding portal rings */}
      <AnimatePresence>
        {detected && (
          <>
            {[...Array(3)].map((_, i) => (
              <motion.div
                key={`ring-${i}`}
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  width: '240px',
                  height: '240px',
                  borderRadius: '50%',
                  border: '2px solid rgba(0,255,136,0.4)',
                  transform: 'translate(-50%, -50%)',
                  zIndex: 4,
                  pointerEvents: 'none',
                }}
                initial={{ scale: 1, opacity: 0.6 }}
                animate={{ scale: [1, 6], opacity: [0.6, 0] }}
                transition={{ duration: 1.5, delay: i * 0.3, ease: 'easeOut' }}
              />
            ))}
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
