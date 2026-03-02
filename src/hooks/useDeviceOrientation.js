import { useState, useEffect, useCallback, useRef } from 'react';

export default function useDeviceOrientation() {
  // Normalized values from -1 to 1
  const [orientation, setOrientation] = useState({ x: 0, y: 0 });
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [isGyroscope, setIsGyroscope] = useState(false);
  const mouseRef = useRef({ x: 0, y: 0 });

  // Request permission (required on iOS 13+)
  const requestPermission = useCallback(async () => {
    if (typeof DeviceOrientationEvent !== 'undefined' &&
        typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const result = await DeviceOrientationEvent.requestPermission();
        if (result === 'granted') {
          setPermissionGranted(true);
          setIsGyroscope(true);
          return true;
        }
      } catch {
        // Fall through to mouse fallback
      }
    } else if (typeof DeviceOrientationEvent !== 'undefined') {
      // Android or desktop — no permission needed
      setPermissionGranted(true);
      return true;
    }
    // Fallback: use mouse/touch
    setPermissionGranted(true);
    return true;
  }, []);

  // Device orientation handler
  useEffect(() => {
    if (!permissionGranted) return;

    let hasReceivedEvent = false;

    const handleOrientation = (e) => {
      if (e.gamma === null && e.beta === null) return;
      hasReceivedEvent = true;
      setIsGyroscope(true);
      // gamma: left/right tilt (-90 to 90)
      // beta: front/back tilt (-180 to 180)
      const x = Math.max(-1, Math.min(1, (e.gamma || 0) / 45));
      const y = Math.max(-1, Math.min(1, ((e.beta || 0) - 45) / 45));
      setOrientation({ x, y });
    };

    window.addEventListener('deviceorientation', handleOrientation);

    // If no gyro event after 1s, confirm mouse fallback
    const fallbackTimer = setTimeout(() => {
      if (!hasReceivedEvent) {
        setIsGyroscope(false);
      }
    }, 1000);

    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
      clearTimeout(fallbackTimer);
    };
  }, [permissionGranted]);

  // Mouse/touch fallback
  useEffect(() => {
    if (!permissionGranted || isGyroscope) return;

    const handleMouseMove = (e) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = (e.clientY / window.innerHeight) * 2 - 1;
      mouseRef.current = { x, y };
      setOrientation({ x, y });
    };

    const handleTouchMove = (e) => {
      if (e.touches.length === 0) return;
      const touch = e.touches[0];
      const x = (touch.clientX / window.innerWidth) * 2 - 1;
      const y = (touch.clientY / window.innerHeight) * 2 - 1;
      mouseRef.current = { x, y };
      setOrientation({ x, y });
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('touchmove', handleTouchMove, { passive: true });

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, [permissionGranted, isGyroscope]);

  return { orientation, requestPermission, permissionGranted, isGyroscope };
}
