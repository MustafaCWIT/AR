import { useEffect, useRef, useState, useCallback } from 'react';
import jsQR from 'jsqr';
import { motion, AnimatePresence } from 'framer-motion';
import { ScanLine, Zap, AlertCircle, RefreshCw } from 'lucide-react';

// Valid QR code patterns for M&M Multiverse campaign
const VALID_CODES = [
  'MM-MULTIVERSE-2026',
  'MM-PORTAL-ACTIVATE',
  'mms-ar-experience',
];

function isValidCode(text) {
  const normalized = text.trim().toLowerCase();
  return VALID_CODES.some((code) => normalized.includes(code.toLowerCase()));
}

function truncate(text, max = 40) {
  return text.length > max ? text.slice(0, max) + '…' : text;
}

export default function QRScanner({ onScanned }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const detectedRef = useRef(false);

  const [isScanning, setIsScanning] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [detected, setDetected] = useState(false);
  const [error, setError] = useState(null);
  const [invalidScanned, setInvalidScanned] = useState(null);
  const [needsTap, setNeedsTap] = useState(true);

  // Full stop — cancels RAF AND releases the camera stream (used on unmount / retry)
  const stopScan = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsScanning(false);
  }, []);

  // Soft stop — cancels RAF only, keeps the stream alive so it can be
  // handed off to the AR background without closing + reopening the camera
  const stopRaf = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsScanning(false);
  }, []);

  const scanFrame = useCallback((onFound) => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
      rafRef.current = requestAnimationFrame(() => scanFrame(onFound));
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'dontInvert',
    });

    if (code) {
      onFound(code.data);
      return;
    }

    rafRef.current = requestAnimationFrame(() => scanFrame(onFound));
  }, []);

  const startScanner = useCallback(async () => {
    detectedRef.current = false;
    setDetected(false);
    setInvalidScanned(null);
    setError(null);
    setIsInitializing(true);

    let stream;
    try {
      // Low resolution is intentional — jsQR decodes fine at 640×480, and smaller
      // constraints mean faster camera negotiation on mobile (saves ~1-2 seconds).
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
    } catch (err) {
      setIsInitializing(false);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError('Camera permission denied. Tap the lock/camera icon in your browser address bar to allow access, then reload.');
      } else if (err.name === 'NotFoundError') {
        setError('No camera found on this device.');
      } else if (err.name === 'NotReadableError') {
        setError('Camera is in use by another app — close it and try again.');
      } else if (window.location.protocol === 'http:' && window.location.hostname !== 'localhost') {
        setError('HTTPS required — camera is blocked on insecure connections.');
      } else {
        setError(`Camera error: ${err.message || err.name}`);
      }
      return;
    }

    streamRef.current = stream;
    const video = videoRef.current;
    if (!video) { stream.getTracks().forEach((t) => t.stop()); return; }
    video.srcObject = stream;
    // autoPlay + muted + playsInline covers iOS/Android autoplay policies.
    // Still call play() explicitly for browsers that need it, but don't crash if it rejects.
    try {
      await video.play();
    } catch {
      // Most browsers will autoplay because of the attribute; a rejection here is non-fatal.
    }

    setIsInitializing(false);
    setIsScanning(true);

    scanFrame((decodedText) => {
      // Guard against firing twice
      if (detectedRef.current) return;
      detectedRef.current = true;

      if (!isValidCode(decodedText)) {
        // Invalid — full stop and show error
        stopScan();
        setInvalidScanned(decodedText);
        return;
      }

      // Valid — stop only the RAF loop, keep the stream alive
      // so the AR background can reuse it without reopening the camera
      const liveStream = streamRef.current;
      stopRaf();
      streamRef.current = null; // prevent stopScan (cleanup) from killing it

      setDetected(true);
      setTimeout(() => onScanned(decodedText, liveStream), 800);
    });
  }, [scanFrame, stopScan, stopRaf, onScanned]);

  const handleLaunch = useCallback(async () => {
    setNeedsTap(false);
    if (typeof DeviceOrientationEvent !== 'undefined' &&
        typeof DeviceOrientationEvent.requestPermission === 'function') {
      try { await DeviceOrientationEvent.requestPermission(); } catch { /* ignore */ }
    }
    startScanner().catch((err) => {
      setError(`Camera error: ${err?.message || err?.name || 'Unknown error'}`);
    });
  }, [startScanner]);

  useEffect(() => {
    return () => { stopScan(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const bracketColor = detected ? '#00ff88' : invalidScanned ? '#ff4b4b' : '#7b68ee';

  if (needsTap) {
    return (
      <div style={{ position: 'fixed', inset: 0, background: '#000', zIndex: 10,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        gap: '1.5rem', padding: '2rem' }}>
        <motion.div style={{ fontSize: 'clamp(0.6rem, 2vmin, 0.75rem)', letterSpacing: '0.3em',
          textTransform: 'uppercase', color: '#7b68ee', fontWeight: 600 }}
          animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 2, repeat: Infinity }}>
          M&amp;M&apos;s Multiverse
        </motion.div>
        <div style={{ fontSize: 'clamp(1.1rem, 4vmin, 1.4rem)', fontWeight: 700, color: '#fff',
          textAlign: 'center' }}>
          Ready to Enter the Portal?
        </div>
        <div style={{ fontSize: 'clamp(0.75rem, 2.5vmin, 0.9rem)', color: 'rgba(255,255,255,0.5)',
          textAlign: 'center', maxWidth: '280px' }}>
          Tap below to open camera and scan the M&amp;M&apos;s QR code
        </div>
        <motion.button onClick={handleLaunch}
          style={{ marginTop: '0.5rem', padding: '0.9rem 2.5rem', fontSize: 'clamp(0.9rem, 3vmin, 1.05rem)',
            fontWeight: 700, color: '#fff', background: 'rgba(123,104,238,0.3)',
            border: '1px solid rgba(123,104,238,0.6)', borderRadius: '30px', cursor: 'pointer' }}
          whileTap={{ scale: 0.95 }}
          whileHover={{ background: 'rgba(123,104,238,0.45)' }}>
          Start Scanning
        </motion.button>
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000', zIndex: 10, overflow: 'hidden' }}>

      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        controls={false}
        disablePictureInPicture
        disableRemotePlayback
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', zIndex: 1, pointerEvents: 'none' }}
      />
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {/* Dark overlay with cutout */}
      <div
        style={{
          position: 'absolute',
          top: '50%', left: '50%',
          width: '240px', height: '240px',
          transform: 'translate(-50%, -50%)',
          boxShadow: '0 0 0 9999px rgba(0,0,0,0.7)',
          zIndex: 2,
          pointerEvents: 'none',
        }}
      />

      {/* Scanning frame corners */}
      <div
        style={{
          position: 'absolute',
          top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 3, width: '240px', height: '240px',
          pointerEvents: 'none',
        }}
      >
        {[
          { top: 0, left: 0, borderTop: `3px solid ${bracketColor}`, borderLeft: `3px solid ${bracketColor}` },
          { top: 0, right: 0, borderTop: `3px solid ${bracketColor}`, borderRight: `3px solid ${bracketColor}` },
          { bottom: 0, left: 0, borderBottom: `3px solid ${bracketColor}`, borderLeft: `3px solid ${bracketColor}` },
          { bottom: 0, right: 0, borderBottom: `3px solid ${bracketColor}`, borderRight: `3px solid ${bracketColor}` },
        ].map((style, i) => (
          <motion.div
            key={i}
            style={{ position: 'absolute', width: '36px', height: '36px', ...style }}
            animate={detected ? { scale: [1, 1.1, 1] } : {}}
            transition={{ duration: 0.3 }}
          />
        ))}

        {/* Scanning line */}
        {!detected && !invalidScanned && isScanning && (
          <motion.div
            style={{
              position: 'absolute', left: '10%', right: '10%', height: '2px',
              background: 'linear-gradient(90deg, transparent, #7b68ee, transparent)',
              boxShadow: '0 0 8px #7b68ee',
            }}
            animate={{ top: ['10%', '90%', '10%'] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}
      </div>

      {/* Text content below frame */}
      <div
        style={{
          position: 'absolute',
          top: 'calc(50% + 140px)',
          left: 0, right: 0,
          zIndex: 3, textAlign: 'center', padding: '0 2rem',
        }}
      >
        <AnimatePresence mode="wait">

          {/* INVALID CODE screen */}
          {invalidScanned && !detected && (
            <motion.div
              key="invalid"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
            >
              <motion.div
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
                  padding: '0.6rem 1.2rem',
                  background: 'rgba(255,75,75,0.15)', borderRadius: '25px',
                  border: '1px solid rgba(255,75,75,0.5)', marginBottom: '0.75rem',
                }}
                animate={{ boxShadow: ['0 0 0px rgba(255,75,75,0)', '0 0 20px rgba(255,75,75,0.3)', '0 0 0px rgba(255,75,75,0)'] }}
                transition={{ duration: 1.2, repeat: Infinity }}
              >
                <AlertCircle size={16} color="#ff4b4b" />
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#ff4b4b' }}>Wrong QR Code</span>
              </motion.div>

              <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.6)', marginBottom: '0.4rem' }}>
                This code is not an M&amp;M&apos;s portal code:
              </div>
              <div
                style={{
                  display: 'inline-block', padding: '0.35rem 0.9rem',
                  background: 'rgba(255,255,255,0.07)', borderRadius: '8px',
                  border: '1px solid rgba(255,255,255,0.12)',
                  fontSize: '0.72rem', color: 'rgba(255,255,255,0.45)',
                  fontFamily: 'monospace', wordBreak: 'break-all',
                  maxWidth: '260px', marginBottom: '1.2rem',
                }}
              >
                {truncate(invalidScanned)}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)', marginBottom: '1.2rem' }}>
                Please scan the official M&amp;M&apos;s Multiverse QR code to continue.
              </div>
              <motion.button
                onClick={startScanner}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
                  padding: '0.6rem 1.5rem', fontSize: '0.85rem', fontWeight: 700,
                  color: '#fff', background: 'rgba(123,104,238,0.25)',
                  border: '1px solid rgba(123,104,238,0.6)', borderRadius: '25px', cursor: 'pointer',
                }}
                whileTap={{ scale: 0.95 }}
                whileHover={{ background: 'rgba(123,104,238,0.4)' }}
              >
                <RefreshCw size={14} /> Try Again
              </motion.button>
            </motion.div>
          )}

          {/* SCANNING screen */}
          {!invalidScanned && !detected && (
            <motion.div
              key="scanning"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <div style={{ fontSize: '0.7rem', letterSpacing: '0.3em', textTransform: 'uppercase', color: '#7b68ee', marginBottom: '0.5rem', fontWeight: 600 }}>
                M&amp;M&apos;s Multiverse
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff', marginBottom: '0.4rem' }}>
                Scan the Portal Code
              </div>
              <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)', maxWidth: '260px', margin: '0 auto' }}>
                Point your camera at the M&amp;M&apos;s QR code to unlock hidden dimensions
              </div>

              {/* Camera initializing spinner */}
              {isInitializing && !error && (
                <motion.div
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
                    marginTop: '1rem', padding: '0.4rem 1rem',
                    background: 'rgba(255,255,255,0.06)', borderRadius: '20px',
                    border: '1px solid rgba(255,255,255,0.12)',
                    fontSize: '0.75rem', color: 'rgba(255,255,255,0.45)',
                  }}
                  animate={{ opacity: [0.4, 0.8, 0.4] }}
                  transition={{ duration: 1.2, repeat: Infinity }}
                >
                  {/* Spinning dots */}
                  <svg width="14" height="14" viewBox="0 0 14 14">
                    <motion.circle cx="7" cy="7" r="5" fill="none" stroke="rgba(255,255,255,0.4)"
                      strokeWidth="1.5" strokeDasharray="20" strokeLinecap="round"
                      animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                      style={{ transformOrigin: '7px 7px' }} />
                  </svg>
                  Starting camera...
                </motion.div>
              )}

              {isScanning && (
                <motion.div
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                    marginTop: '1rem', padding: '0.4rem 1rem',
                    background: 'rgba(123,104,238,0.15)', borderRadius: '20px',
                    border: '1px solid rgba(123,104,238,0.3)',
                    fontSize: '0.75rem', color: '#7b68ee',
                  }}
                  animate={{ opacity: [0.5, 1, 0.5] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                >
                  <ScanLine size={14} />
                  Scanning...
                </motion.div>
              )}

              {error && (
                <div style={{ marginTop: '1rem', fontSize: '0.8rem', color: '#ff6b6b', maxWidth: '280px', margin: '1rem auto 0' }}>
                  {error}
                </div>
              )}

            </motion.div>
          )}

          {/* SUCCESS screen */}
          {detected && (
            <motion.div
              key="detected"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 200 }}
            >
              <motion.div
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
                  padding: '0.6rem 1.5rem',
                  background: 'rgba(0,255,136,0.15)', borderRadius: '25px',
                  border: '1px solid rgba(0,255,136,0.4)', marginBottom: '0.75rem',
                }}
                animate={{ boxShadow: ['0 0 0px rgba(0,255,136,0)', '0 0 30px rgba(0,255,136,0.3)', '0 0 0px rgba(0,255,136,0)'] }}
                transition={{ duration: 1, repeat: Infinity }}
              >
                <Zap size={16} color="#00ff88" />
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#00ff88' }}>Portal Detected</span>
              </motion.div>
              <div style={{ fontSize: '1rem', fontWeight: 600, color: '#fff' }}>
                Opening Multiverse...
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>

      {/* Expanding portal rings on success */}
      <AnimatePresence>
        {detected && [...Array(3)].map((_, i) => (
          <motion.div
            key={`ring-${i}`}
            style={{
              position: 'absolute', top: '50%', left: '50%',
              width: '240px', height: '240px', borderRadius: '50%',
              border: '2px solid rgba(0,255,136,0.4)',
              transform: 'translate(-50%, -50%)',
              zIndex: 4, pointerEvents: 'none',
            }}
            initial={{ scale: 1, opacity: 0.6 }}
            animate={{ scale: [1, 6], opacity: [0.6, 0] }}
            transition={{ duration: 1.5, delay: i * 0.3, ease: 'easeOut' }}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}
