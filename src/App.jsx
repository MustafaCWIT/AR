import { useCallback, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import useGameState from './hooks/useGameState';
import useDeviceOrientation from './hooks/useDeviceOrientation';
import useCamera from './hooks/useCamera';
import QRScanner from './components/QRScanner';
import IntroScreen from './components/IntroScreen';
import CameraBackground from './components/CameraBackground';
import ARExperience from './components/ARExperience';
import DimensionTransition from './components/DimensionTransition';
import HUD from './components/HUD';
import ScoreScreen from './components/ScoreScreen';
import { PHASE } from './utils/constants';
import './App.css';

function App() {
  const {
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
  } = useGameState();

  const { requestPermission } = useDeviceOrientation();
  const { stream, startCamera } = useCamera();

  const handleQrScanned = useCallback(async () => {
    await requestPermission();
    onQrScanned();
  }, [requestPermission, onQrScanned]);

  const handleStart = useCallback(async () => {
    // Start camera for non-AR fallback background
    await startCamera();
    startGame();
  }, [startCamera, startGame]);

  // Next target for HUD
  const nextTarget = useMemo(() => {
    if (!currentDimension) return { color: null, name: null };
    for (let i = 0; i < currentDimension.orbCount; i++) {
      if (!capturedOrbs.includes(i)) {
        return {
          color: currentDimension.colors[i % currentDimension.colors.length],
          name: currentDimension.colorNames[i % currentDimension.colorNames.length],
        };
      }
    }
    return { color: null, name: null };
  }, [currentDimension, capturedOrbs]);

  const isARPhase = phase === PHASE.MULTIVERSE || phase === PHASE.DIMENSION;

  return (
    <div className="app">
      {/* QR Scanner — entry point */}
      <AnimatePresence>
        {phase === PHASE.QR_SCAN && <QRScanner onScanned={handleQrScanned} />}
      </AnimatePresence>

      {/* Portal reveal after scan */}
      <AnimatePresence>
        {phase === PHASE.INTRO && <IntroScreen onStart={handleStart} />}
      </AnimatePresence>

      {/* Camera fallback background (shown when WebXR AR is not active) */}
      {isARPhase && <CameraBackground stream={stream} />}

      {/* AR Experience — single Canvas with WebXR, handles both multiverse + dimension */}
      {isARPhase && (
        <ARExperience
          phase={phase}
          currentDimension={currentDimension}
          currentDimensionIndex={currentDimensionIndex}
          alignedPortals={alignedPortals}
          capturedOrbs={capturedOrbs}
          onAlignPortal={alignPortal}
          onEnterDimension={enterDimension}
          onCaptureOrb={captureOrb}
          onCompleteDimension={completeDimension}
        />
      )}

      {/* Dimension transition */}
      <AnimatePresence>
        {phase === PHASE.TRANSITION && (
          <DimensionTransition dimension={currentDimension} />
        )}
      </AnimatePresence>

      {/* HUD overlay */}
      {isARPhase && (
        <HUD
          score={score}
          phase={phase}
          currentDimension={currentDimension}
          currentDimensionIndex={currentDimensionIndex}
          totalDimensions={totalDimensions}
          capturedOrbs={capturedOrbs}
          alignedPortals={alignedPortals}
          targetColor={nextTarget.color}
          targetColorName={nextTarget.name}
        />
      )}

      {/* Final score */}
      <AnimatePresence>
        {phase === PHASE.COMPLETE && (
          <ScoreScreen
            score={score}
            dimensionScores={dimensionScores}
            onRestart={restart}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
