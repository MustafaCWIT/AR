import { useCallback, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import useGameState from './hooks/useGameState';
import useDeviceOrientation from './hooks/useDeviceOrientation';
import useCamera from './hooks/useCamera';
import QRScanner from './components/QRScanner';
import CameraBackground from './components/CameraBackground';
import ARExperience from './components/ARExperience';
import ARJSExperience from './components/ARJSExperience';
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
    startGame,
    alignPortal,
    enterDimension,
    captureOrb,
    completeDimension,
    restart,
  } = useGameState();

  const { requestPermission, orientation } = useDeviceOrientation();
  const { stream, acceptStream, startCamera } = useCamera();

  // QR scanner passes its live stream so the AR background reuses it
  // immediately — no camera close/reopen gap on the device.
  const handleQrScanned = useCallback(async (_, liveStream) => {
    await requestPermission();
    if (liveStream) {
      acceptStream(liveStream);
    } else {
      await startCamera();
    }
    startGame();
  }, [requestPermission, acceptStream, startCamera, startGame]);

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

      {/* AR.js true marker-based AR — portals anchor to physical markers */}
      {isARPhase && <ARJSExperience />}

      {/* Camera fallback background (shown when AR.js hasn't started yet) */}
      {isARPhase && !window.THREEx && <CameraBackground stream={stream} />}

      {/* Fake-AR overlay experience (fallback if AR.js unavailable) */}
      {isARPhase && !window.THREEx && (
        <ARExperience
          phase={phase}
          currentDimension={currentDimension}
          currentDimensionIndex={currentDimensionIndex}
          alignedPortals={alignedPortals}
          capturedOrbs={capturedOrbs}
          orientation={orientation}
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
