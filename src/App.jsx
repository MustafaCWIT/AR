import { useCallback } from 'react';
import { AnimatePresence } from 'framer-motion';
import useGameState from './hooks/useGameState';
import useDeviceOrientation from './hooks/useDeviceOrientation';
import QRScanner from './components/QRScanner';
import ARJSExperience from './components/ARJSExperience';
import DimensionTransition from './components/DimensionTransition';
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

  const { requestPermission } = useDeviceOrientation();

  // QR scanned → request gyro permission → go straight into AR
  const handleQrScanned = useCallback(async () => {
    await requestPermission();
    startGame();
  }, [requestPermission, startGame]);

  const isARPhase = phase === PHASE.MULTIVERSE || phase === PHASE.DIMENSION;

  return (
    <div className="app">

      {/* QR Scanner — entry point */}
      <AnimatePresence>
        {phase === PHASE.QR_SCAN && <QRScanner onScanned={handleQrScanned} />}
      </AnimatePresence>

      {/* AR experience — manages its own camera, HUD, and full game loop */}
      {isARPhase && (
        <ARJSExperience
          phase={phase}
          score={score}
          currentDimension={currentDimension}
          currentDimensionIndex={currentDimensionIndex}
          totalDimensions={totalDimensions}
          alignedPortals={alignedPortals}
          capturedOrbs={capturedOrbs}
          onAlignPortal={alignPortal}
          onEnterDimension={enterDimension}
          onCaptureOrb={captureOrb}
          onCompleteDimension={completeDimension}
        />
      )}

      {/* Dimension transition overlay */}
      <AnimatePresence>
        {phase === PHASE.TRANSITION && (
          <DimensionTransition dimension={currentDimension} />
        )}
      </AnimatePresence>

      {/* Final score screen */}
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
