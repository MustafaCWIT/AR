import { useState, useCallback } from 'react';
import { PHASE, POINTS } from '../utils/constants';
import dimensions from '../config/dimensions';

export default function useGameState() {
  const [phase, setPhase] = useState(PHASE.QR_SCAN);
  const [score, setScore] = useState(0);
  const [currentDimensionIndex, setCurrentDimensionIndex] = useState(0);
  const [alignedPortals, setAlignedPortals] = useState([]);
  const [capturedOrbs, setCapturedOrbs] = useState([]);
  const [dimensionScores, setDimensionScores] = useState([]);

  const currentDimension = dimensions[currentDimensionIndex] || null;
  const totalDimensions = dimensions.length;

  const onQrScanned = useCallback(() => {
    setPhase(PHASE.INTRO);
  }, []);

  const startGame = useCallback(() => {
    setPhase(PHASE.MULTIVERSE);
    setScore(0);
    setAlignedPortals([]);
    setCapturedOrbs([]);
    setDimensionScores([]);
    setCurrentDimensionIndex(0);
  }, []);

  const alignPortal = useCallback((portalIndex) => {
    setAlignedPortals((prev) => {
      if (prev.includes(portalIndex)) return prev;
      return [...prev, portalIndex];
    });
    setScore((prev) => prev + POINTS.PORTAL_ALIGN);
  }, []);

  const enterDimension = useCallback((dimensionIndex) => {
    setCurrentDimensionIndex(dimensionIndex);
    setPhase(PHASE.TRANSITION);
    setCapturedOrbs([]);
    setTimeout(() => setPhase(PHASE.DIMENSION), 1500);
  }, []);

  const captureOrb = useCallback((orbId) => {
    setCapturedOrbs((prev) => {
      if (prev.includes(orbId)) return prev;
      return [...prev, orbId];
    });
    setScore((prev) => prev + POINTS.ENERGY_CAPTURE);
  }, []);

  const completeDimension = useCallback(() => {
    const dimScore = capturedOrbs.length * POINTS.ENERGY_CAPTURE + POINTS.DIMENSION_COMPLETE;
    setScore((prev) => prev + POINTS.DIMENSION_COMPLETE);
    setDimensionScores((prev) => [...prev, { dimension: currentDimension?.name, score: dimScore }]);

    const nextIndex = currentDimensionIndex + 1;
    if (nextIndex < totalDimensions) {
      setCurrentDimensionIndex(nextIndex);
      setCapturedOrbs([]);
      setAlignedPortals([]); // reset so user must re-align for next dimension
      setPhase(PHASE.MULTIVERSE);
    } else {
      setPhase(PHASE.COMPLETE);
    }
  }, [capturedOrbs, currentDimension, currentDimensionIndex, totalDimensions]);

  const restart = useCallback(() => {
    setPhase(PHASE.QR_SCAN);
    setScore(0);
    setCurrentDimensionIndex(0);
    setAlignedPortals([]);
    setCapturedOrbs([]);
    setDimensionScores([]);
  }, []);

  return {
    phase,
    score,
    currentDimension,
    currentDimensionIndex,
    totalDimensions,
    alignedPortals,
    capturedOrbs,
    dimensionScores,
    onQrScanned,
    startGame,
    alignPortal,
    enterDimension,
    captureOrb,
    completeDimension,
    restart,
  };
}
