import { useState, useCallback, useRef } from 'react';

export default function useCamera() {
  const [stream, setStream] = useState(null);
  const [error, setError] = useState(null);
  const [isActive, setIsActive] = useState(false);
  const videoRef = useRef(null);

  // Accept an already-open stream (e.g. reused from QR scanner)
  // so we never close + reopen the camera between phases.
  const acceptStream = useCallback((mediaStream) => {
    setStream(mediaStream);
    setIsActive(true);
    setError(null);
  }, []);

  const startCamera = useCallback(async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      setStream(mediaStream);
      setIsActive(true);
      setError(null);
      return mediaStream;
    } catch (err) {
      console.warn('Camera not available:', err.message);
      setError(err.message);
      setIsActive(false);
      return null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
      setIsActive(false);
    }
  }, [stream]);

  const attachToVideo = useCallback((videoElement) => {
    if (videoElement && stream) {
      videoElement.srcObject = stream;
      videoRef.current = videoElement;
    }
  }, [stream]);

  return { stream, isActive, error, startCamera, acceptStream, stopCamera, attachToVideo };
}
