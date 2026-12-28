/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CubeRenderer, MoveSource } from './game/CubeRenderer';
import { CubeAudio } from './game/audio';
import {
  applyMove,
  createSolvedGridPuzzle,
  formatMoveNotation,
  formatTime,
  generateScramble,
  getNextHintMove,
  invertMove,
  isCubeSolved,
  parseMoveNotation,
  pushWithCancellation,
} from './game/cubeLogic';
import {
  PyraminxState,
  applyPyraminxMove,
  createSolvedPyraminx,
  formatPyraminxNotation,
  generatePyraminxScramble,
  getNextPyraminxHint,
  invertPyraminxMove,
  isPyraminxSolved,
  parsePyraminxNotation,
  pushPyraminxWithCancellation,
} from './game/pyraminxLogic';
import {
  SkewbState,
  applySkewbMove,
  createSolvedSkewb,
  formatSkewbNotation,
  generateSkewbScramble,
  getNextSkewbHint,
  invertSkewbMove,
  isSkewbSolved,
  parseSkewbNotation,
  pushSkewbWithCancellation,
} from './game/skewbLogic';
import {
  MegaminxState,
  applyMegaminxMove,
  createSolvedMegaminx,
  formatMegaminxNotation,
  generateMegaminxScramble,
  getNextMegaminxHint,
  invertMegaminxMove,
  isMegaminxSolved,
  parseMegaminxNotation,
  pushMegaminxWithCancellation,
} from './game/megaminxLogic';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { auth, googleProvider, isNativeCapacitorApp, testConnection } from './firebase';
import {
  clearSolveRecords,
  loadBestRecords,
  loadMuted,
  loadPuzzleShape,
  loadSkinId,
  loadSolveHistory,
  loadThemeId,
  saveBestRecord,
  saveLocalRecordsSnapshot,
  saveMuted,
  savePuzzleShape,
  saveSkinId,
  saveThemeId,
} from './game/storage';
import {
  deleteCloudSolves,
  pushPreferencesToCloud,
  pushSolveToCloud,
  syncUserDataOnSignIn,
} from './game/cloudSync';
import { SolveHistoryMap } from './game/records';
import { ThemeId, getThemeById } from './game/themes';
import { SkinId } from './game/skins';
import {
  BestRecordsMap,
  CubeMove,
  CubeSize,
  CubeState,
  GamePhase,
  GameSnapshot,
  MegaminxMove,
  PuzzleMove,
  PuzzleShape,
  PyraminxMove,
  RecordKey,
  SkewbMove,
  getPuzzleDisplayLabel,
  getRecordKey,
} from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { CubeHud } from './components/CubeHud';
import { ControlDock } from './components/ControlDock';
import { StatusModal } from './components/StatusModal';
import { RecordsModal } from './components/RecordsModal';
import { AuthAccountSummary } from './components/GoogleSignInBar';

function getInitialAutoStart(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const timerElRef = useRef<HTMLSpanElement | null>(null);
  const rendererRef = useRef<CubeRenderer | null>(null);
  const audioRef = useRef<CubeAudio | null>(null);

  const initialShape = loadPuzzleShape();
  const shapeRef = useRef<PuzzleShape>(initialShape);
  const sizeRef = useRef<CubeSize>(3);
  const phaseRef = useRef<GamePhase>(getInitialAutoStart() ? 'playing' : 'title');

  const cubeStateRef = useRef<CubeState>(
    createSolvedGridPuzzle(
      initialShape === 'cuboid' || initialShape === 'sphere' ? initialShape : 'cube',
      3,
    ),
  );
  const pyrStateRef = useRef<PyraminxState>(createSolvedPyraminx());
  const skewbStateRef = useRef<SkewbState>(createSolvedSkewb());
  const megaminxStateRef = useRef<MegaminxState>(createSolvedMegaminx());
  const cubeStackRef = useRef<CubeMove[]>([]);
  const pyrStackRef = useRef<PyraminxMove[]>([]);
  const skewbStackRef = useRef<SkewbMove[]>([]);
  const megaminxStackRef = useRef<MegaminxMove[]>([]);
  const playerMovesRef = useRef<PuzzleMove[]>([]);
  const isScrambledRef = useRef(false);
  const timerRunningRef = useRef(false);
  const timerAccumMsRef = useRef(0);
  const timerStartedAtRef = useRef(0);
  const scrambleCountRef = useRef(0);
  const hintTimerRef = useRef<number | null>(null);
  const hintMoveTimerRef = useRef<number | null>(null);

  const [phase, setPhase] = useState<GamePhase>(phaseRef.current);
  const [shape, setShape] = useState<PuzzleShape>(initialShape);
  const [size, setSize] = useState<CubeSize>(3);
  const [moves, setMoves] = useState(0);
  const [isScrambled, setIsScrambled] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canHint, setCanHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hintText, setHintText] = useState<string | null>(null);
  const [muted, setMuted] = useState<boolean>(() => loadMuted());
  const [themeId, setThemeId] = useState<ThemeId>(() => loadThemeId());
  const [skinId, setSkinId] = useState<SkinId>(() => loadSkinId());
  const [bestRecords, setBestRecords] = useState<BestRecordsMap>(() => loadBestRecords());
  const [solveHistory, setSolveHistory] = useState<SolveHistoryMap>(() => loadSolveHistory());
  const [recordsOpen, setRecordsOpen] = useState(false);
  const [lastEntryId, setLastEntryId] = useState<string | null>(null);
  const [victorySnapshot, setVictorySnapshot] = useState<GameSnapshot | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const recordsOpenRef = useRef(false);
  const resumeTimerOnRecordsCloseRef = useRef(false);
  const prefsSyncTimerRef = useRef<number | null>(null);
  const hydratedCloudUidRef = useRef<string | null>(null);
  const applyingCloudPrefsRef = useRef(false);
  const firebaseUidRef = useRef<string | null>(null);
  firebaseUidRef.current = firebaseUser?.emailVerified ? firebaseUser.uid : null;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const themeIdRef = useRef(themeId);
  themeIdRef.current = themeId;
  const skinIdRef = useRef(skinId);
  skinIdRef.current = skinId;

  const isCurrentPuzzleSolved = useCallback(() => {
    const s = shapeRef.current;
    if (s === 'pyraminx') return isPyraminxSolved(pyrStateRef.current);
    if (s === 'skewb') return isSkewbSolved(skewbStateRef.current);
    if (s === 'megaminx') return isMegaminxSolved(megaminxStateRef.current);
    return isCubeSolved(cubeStateRef.current);
  }, []);

  const hasCurrentHint = useCallback(() => {
    const s = shapeRef.current;
    if (s === 'pyraminx') return pyrStackRef.current.length > 0;
    if (s === 'skewb') return skewbStackRef.current.length > 0;
    if (s === 'megaminx') return megaminxStackRef.current.length > 0;
    return cubeStackRef.current.length > 0;
  }, []);

  const syncTimerDom = useCallback(() => {
    if (!timerElRef.current) return;
    const elapsed =
      timerAccumMsRef.current +
      (timerRunningRef.current ? performance.now() - timerStartedAtRef.current : 0);
    timerElRef.current.textContent = formatTime(elapsed);
  }, []);

  const syncBodyAttributes = useCallback(
    (nextPhase: GamePhase) => {
      document.body.dataset.state = nextPhase;
      document.body.dataset.shape = shapeRef.current;
      document.body.dataset.size = String(sizeRef.current);
      document.body.dataset.moves = String(playerMovesRef.current.length);
      document.body.dataset.scrambled = String(isScrambledRef.current);
      document.body.dataset.solved = String(isCurrentPuzzleSolved());
    },
    [isCurrentPuzzleSolved],
  );

  const clearHintText = useCallback((delayMs = 0) => {
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    if (delayMs <= 0) {
      setHintText(null);
    } else {
      hintTimerRef.current = window.setTimeout(() => {
        setHintText(null);
        hintTimerRef.current = null;
      }, delayMs);
    }
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRunningRef.current) {
      timerAccumMsRef.current += performance.now() - timerStartedAtRef.current;
      timerRunningRef.current = false;
    }
    syncTimerDom();
  }, [syncTimerDom]);

  const resetTimer = useCallback(() => {
    timerRunningRef.current = false;
    timerAccumMsRef.current = 0;
    timerStartedAtRef.current = 0;
    syncTimerDom();
  }, [syncTimerDom]);

  const updatePhase = useCallback(
    (next: GamePhase) => {
      phaseRef.current = next;
      setPhase(next);
      rendererRef.current?.setPhase(next);
      audioRef.current?.setPhase(next);
      syncBodyAttributes(next);
    },
    [syncBodyAttributes],
  );

  const handleMoveCommitted = useCallback(
    (move: PuzzleMove, source: MoveSource) => {
      const currentShape = shapeRef.current;
      const currentSize = sizeRef.current;

      if (move.kind === 'pyraminx') {
        pyrStateRef.current = applyPyraminxMove(pyrStateRef.current, move);
        pyrStackRef.current = pushPyraminxWithCancellation(pyrStackRef.current, move);
      } else if (move.kind === 'skewb') {
        skewbStateRef.current = applySkewbMove(skewbStateRef.current, move);
        skewbStackRef.current = pushSkewbWithCancellation(skewbStackRef.current, move);
      } else if (move.kind === 'megaminx') {
        megaminxStateRef.current = applyMegaminxMove(megaminxStateRef.current, move);
        megaminxStackRef.current = pushMegaminxWithCancellation(megaminxStackRef.current, move);
      } else {
        cubeStateRef.current = applyMove(cubeStateRef.current, move);
        cubeStackRef.current = pushWithCancellation(
          cubeStackRef.current,
          move,
          currentSize,
          currentShape,
        );
      }

      if (source === 'scramble') {
        scrambleCountRef.current = Math.max(0, scrambleCountRef.current - 1);
        audioRef.current?.playSnap('scramble');
        if (scrambleCountRef.current === 0) {
          setBusy(false);
          setCanHint(hasCurrentHint());
        }
        syncBodyAttributes(phaseRef.current);
        return;
      }

      if (source === 'undo') {
        playerMovesRef.current = playerMovesRef.current.slice(0, -1);
        audioRef.current?.playSnap('undo');
      } else {
        if (isScrambledRef.current && !timerRunningRef.current && phaseRef.current === 'playing') {
          timerStartedAtRef.current = performance.now();
          timerRunningRef.current = true;
        }
        playerMovesRef.current = [...playerMovesRef.current, move];
        audioRef.current?.playSnap('turn');
      }

      const moveCount = playerMovesRef.current.length;
      setMoves(moveCount);
      setCanUndo(moveCount > 0);
      setCanHint(hasCurrentHint());

      if (isScrambledRef.current && isCurrentPuzzleSolved() && phaseRef.current === 'playing') {
        stopTimer();
        const totalMs = Math.round(timerAccumMsRef.current);
        const recKey = getRecordKey(currentShape, currentSize);
        const { records, history, isNewBest, best, entryId } = saveBestRecord(recKey, totalMs, moveCount);
        setBestRecords(records);
        setSolveHistory(history);
        setLastEntryId(entryId);
        const syncedUid = firebaseUidRef.current;
        if (syncedUid) {
          const savedEntry = history[recKey]?.find((e) => e.id === entryId);
          if (savedEntry) {
            void pushSolveToCloud(syncedUid, savedEntry).catch(() => {
              // Error already logged by handleFirestoreError; local copy stays safe
            });
          }
        }
        isScrambledRef.current = false;
        setIsScrambled(false);
        setBusy(false);
        setVictorySnapshot({
          timeMs: totalMs,
          moves: moveCount,
          shape: currentShape,
          size: currentSize,
          label: getPuzzleDisplayLabel(currentShape, currentSize),
          isNewBest,
          best,
        });
        audioRef.current?.playSolvedFanfare();
        rendererRef.current?.triggerVictoryBurst();
        updatePhase('gameover');
        return;
      }

      syncBodyAttributes(phaseRef.current);
    },
    [hasCurrentHint, isCurrentPuzzleSolved, stopTimer, syncBodyAttributes, updatePhase],
  );

  const onMoveCommittedRef = useRef(handleMoveCommitted);
  onMoveCommittedRef.current = handleMoveCommitted;

  // Mount Three.js renderer ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialSkin = loadSkinId();
    audioRef.current = new CubeAudio(loadMuted());
    audioRef.current.setSkin(initialSkin);
    audioRef.current.setPhase(phaseRef.current);
    const renderer = new CubeRenderer(container, {
      onMoveCommitted: (move, source) => onMoveCommittedRef.current(move, source),
      onMoveStart: (durationSec, source) => {
        const weight =
          source === 'scramble'
            ? 'scramble'
            : source === 'undo'
              ? 'undo'
              : source === 'hint'
                ? 'hint'
                : source === 'cancel'
                  ? 'cancel'
                  : 'turn';
        audioRef.current?.playSlide(durationSec, weight);
      },
      onMoveCanceled: () => audioRef.current?.playSnap('cancel'),
      onDragEngage: () => audioRef.current?.playDragEngage(),
      onDragTick: (speed01, crossedThreshold) =>
        audioRef.current?.playDragTick(speed01, crossedThreshold),
      onWebGLContextLost: () => setContextLost(true),
    });
    rendererRef.current = renderer;
    renderer.setTheme(loadThemeId());
    renderer.setSkin(initialSkin);
    renderer.buildPuzzle(shapeRef.current, sizeRef.current);
    renderer.setPhase(phaseRef.current);
    syncBodyAttributes(phaseRef.current);

    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (hintMoveTimerRef.current !== null) window.clearTimeout(hintMoveTimerRef.current);
      if (prefsSyncTimerRef.current !== null) window.clearTimeout(prefsSyncTimerRef.current);
      renderer.dispose();
      rendererRef.current = null;
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, [syncBodyAttributes]);

  // Verify Firestore connectivity on boot and track Google Auth state
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        hydratedCloudUidRef.current = null;
        setAuthError(null);
      }
    });
    return unsub;
  }, []);

  // Sync profile settings & merge solve history when signed in
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;
    if (hydratedCloudUidRef.current === firebaseUser.uid) return;

    let cancelled = false;
    setCloudSyncing(true);
    setAuthError(null);

    syncUserDataOnSignIn(
      firebaseUser,
      {
        themeId: themeIdRef.current,
        skinId: skinIdRef.current,
        puzzleShape: shapeRef.current,
        muted: mutedRef.current,
      },
      loadSolveHistory(),
    )
      .then(({ preferences, history, bestRecords: mergedBest }) => {
        if (cancelled) return;
        hydratedCloudUidRef.current = firebaseUser.uid;
        saveLocalRecordsSnapshot(mergedBest, history);
        setSolveHistory(history);
        setBestRecords(mergedBest);

        applyingCloudPrefsRef.current = true;
        setThemeId(preferences.themeId);
        saveThemeId(preferences.themeId);
        rendererRef.current?.setTheme(preferences.themeId);

        setSkinId(preferences.skinId);
        saveSkinId(preferences.skinId);
        audioRef.current?.setSkin(preferences.skinId);
        rendererRef.current?.setSkin(preferences.skinId);

        setMuted(preferences.muted);
        saveMuted(preferences.muted);
        if (audioRef.current) audioRef.current.muted = preferences.muted;

        savePuzzleShape(preferences.puzzleShape);
        if (
          preferences.puzzleShape !== shapeRef.current &&
          !isScrambledRef.current &&
          phaseRef.current !== 'playing'
        ) {
          shapeRef.current = preferences.puzzleShape;
          setShape(preferences.puzzleShape);
          rendererRef.current?.buildPuzzle(preferences.puzzleShape, sizeRef.current);
        }
        window.setTimeout(() => {
          applyingCloudPrefsRef.current = false;
        }, 0);
      })
      .catch(() => {
        if (!cancelled) {
          setAuthError('Не удалось синхронизировать облако. Локальные данные в безопасности.');
        }
      })
      .finally(() => {
        if (!cancelled) setCloudSyncing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser]);

  // Debounced cloud preferences save (skips initial hydration & no-op churn)
  useEffect(() => {
    const uid = firebaseUser?.emailVerified ? firebaseUser.uid : null;
    if (!uid || hydratedCloudUidRef.current !== uid || applyingCloudPrefsRef.current) return;
    if (prefsSyncTimerRef.current !== null) window.clearTimeout(prefsSyncTimerRef.current);
    prefsSyncTimerRef.current = window.setTimeout(() => {
      prefsSyncTimerRef.current = null;
      void pushPreferencesToCloud(uid, {
        themeId,
        skinId,
        puzzleShape: shape,
        muted,
      }).catch(() => {
        // Logged in handleFirestoreError
      });
    }, 1200);
  }, [firebaseUser, themeId, skinId, shape, muted]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (timerRunningRef.current && phaseRef.current === 'playing') {
        syncTimerDom();
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [syncTimerDom]);

  const handleResetPuzzle = useCallback(
    (targetShape: PuzzleShape = shapeRef.current, targetSize: CubeSize = sizeRef.current) => {
      shapeRef.current = targetShape;
      sizeRef.current = targetSize;
      setShape(targetShape);
      setSize(targetSize);
      savePuzzleShape(targetShape);

      if (hintMoveTimerRef.current !== null) {
        window.clearTimeout(hintMoveTimerRef.current);
        hintMoveTimerRef.current = null;
      }

      if (targetShape === 'pyraminx') {
        pyrStateRef.current = createSolvedPyraminx();
      } else if (targetShape === 'skewb') {
        skewbStateRef.current = createSolvedSkewb();
      } else if (targetShape === 'megaminx') {
        megaminxStateRef.current = createSolvedMegaminx();
      } else {
        cubeStateRef.current = createSolvedGridPuzzle(targetShape, targetSize);
      }

      cubeStackRef.current = [];
      pyrStackRef.current = [];
      skewbStackRef.current = [];
      megaminxStackRef.current = [];
      playerMovesRef.current = [];
      scrambleCountRef.current = 0;
      isScrambledRef.current = false;
      setIsScrambled(false);
      setMoves(0);
      setCanUndo(false);
      setCanHint(false);
      setBusy(false);
      clearHintText();
      resetTimer();
      rendererRef.current?.buildPuzzle(targetShape, targetSize);
      rendererRef.current?.resetCamera();
      syncBodyAttributes(phaseRef.current);
    },
    [clearHintText, resetTimer, syncBodyAttributes],
  );

  const handleScramble = useCallback(() => {
    const renderer = rendererRef.current;
    if (!renderer || renderer.isBusy()) return;

    if (hintMoveTimerRef.current !== null) {
      window.clearTimeout(hintMoveTimerRef.current);
      hintMoveTimerRef.current = null;
    }

    const currentShape = shapeRef.current;
    const currentSize = sizeRef.current;
    cubeStackRef.current = [];
    pyrStackRef.current = [];
    skewbStackRef.current = [];
    megaminxStackRef.current = [];
    playerMovesRef.current = [];

    let scrambleMoves: PuzzleMove[];
    if (currentShape === 'pyraminx') {
      pyrStateRef.current = createSolvedPyraminx();
      renderer.buildPuzzle('pyraminx', currentSize);
      scrambleMoves = generatePyraminxScramble(11);
    } else if (currentShape === 'skewb') {
      skewbStateRef.current = createSolvedSkewb();
      renderer.buildPuzzle('skewb', currentSize);
      scrambleMoves = generateSkewbScramble(11);
    } else if (currentShape === 'megaminx') {
      megaminxStateRef.current = createSolvedMegaminx();
      renderer.buildPuzzle('megaminx', currentSize);
      scrambleMoves = generateMegaminxScramble(20);
    } else {
      cubeStateRef.current = createSolvedGridPuzzle(currentShape, currentSize);
      renderer.buildPuzzle(currentShape, currentSize);
      scrambleMoves = generateScramble(currentSize, undefined, Math.random, currentShape);
    }

    scrambleCountRef.current = scrambleMoves.length;
    isScrambledRef.current = true;
    setIsScrambled(true);
    setMoves(0);
    setCanUndo(false);
    setCanHint(false);
    setBusy(true);
    clearHintText();
    resetTimer();

    const scrambleDuration =
      currentShape === 'megaminx'
        ? 0.065
        : currentShape === 'cube' && currentSize >= 4
          ? currentSize === 5
            ? 0.055
            : 0.065
          : 0.085;

    renderer.enqueueMoves(scrambleMoves, {
      duration: scrambleDuration,
      silent: false,
      source: 'scramble',
    });
    syncBodyAttributes(phaseRef.current);
  }, [clearHintText, resetTimer, syncBodyAttributes]);

  const handleStart = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (phaseRef.current === 'gameover') {
      handleResetPuzzle(shapeRef.current, sizeRef.current);
    }
    updatePhase('playing');
  }, [handleResetPuzzle, updatePhase]);

  const handlePlayAgain = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setVictorySnapshot(null);
    updatePhase('playing');
    handleScramble();
  }, [handleScramble, updatePhase]);

  const handlePause = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    stopTimer();
    updatePhase('paused');
  }, [stopTimer, updatePhase]);

  const handleResume = useCallback(() => {
    if (phaseRef.current !== 'paused') return;
    if (isScrambledRef.current && playerMovesRef.current.length > 0 && !isCurrentPuzzleSolved()) {
      timerStartedAtRef.current = performance.now();
      timerRunningRef.current = true;
    }
    updatePhase('playing');
  }, [isCurrentPuzzleSolved, updatePhase]);

  const handleReturnTitle = useCallback(() => {
    stopTimer();
    setVictorySnapshot(null);
    setRecordsOpen(false);
    recordsOpenRef.current = false;
    resumeTimerOnRecordsCloseRef.current = false;
    updatePhase('title');
  }, [stopTimer, updatePhase]);

  const handleOpenRecords = useCallback(() => {
    if (phaseRef.current === 'playing' && timerRunningRef.current) {
      stopTimer();
      resumeTimerOnRecordsCloseRef.current = true;
    } else {
      resumeTimerOnRecordsCloseRef.current = false;
    }
    recordsOpenRef.current = true;
    setRecordsOpen(true);
  }, [stopTimer]);

  const handleCloseRecords = useCallback(() => {
    recordsOpenRef.current = false;
    setRecordsOpen(false);
    if (
      resumeTimerOnRecordsCloseRef.current &&
      phaseRef.current === 'playing' &&
      isScrambledRef.current &&
      !isCurrentPuzzleSolved()
    ) {
      timerStartedAtRef.current = performance.now();
      timerRunningRef.current = true;
    }
    resumeTimerOnRecordsCloseRef.current = false;
  }, [isCurrentPuzzleSolved]);

  const handleClearRecords = useCallback((recordKey?: RecordKey) => {
    const { records, history } = clearSolveRecords(recordKey);
    setBestRecords(records);
    setSolveHistory(history);
    setLastEntryId(null);
    const syncedUid = firebaseUidRef.current;
    if (syncedUid) {
      void deleteCloudSolves(syncedUid, recordKey).catch(() => {
        // Logged by handleFirestoreError
      });
    }
  }, []);

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (isNativeCapacitorApp()) {
        let result;
        try {
          result = await FirebaseAuthentication.signInWithGoogle({
            skipNativeAuth: true,
            useCredentialManager: true,
          });
        } catch (cmError) {
          const cmCode = String((cmError as { code?: string })?.code ?? '');
          const cmMsg = String((cmError as { message?: string })?.message ?? '');
          const cmLower = `${cmCode} ${cmMsg}`.toLowerCase();
          if (cmLower.includes('cancel') || cmLower.includes('12501')) {
            return;
          }
          // Fall back to classic Play Services Google Sign-In dialog if Credential Manager fails
          result = await FirebaseAuthentication.signInWithGoogle({
            skipNativeAuth: true,
            useCredentialManager: false,
          });
        }
        const idToken = result.credential?.idToken;
        if (!idToken) {
          throw new Error('missing-id-token');
        }
        const credential = GoogleAuthProvider.credential(idToken);
        await signInWithCredential(auth, credential);
      } else {
        await signInWithPopup(auth, googleProvider);
      }
    } catch (error) {
      const code = String((error as { code?: string })?.code ?? '');
      const message = String((error as { message?: string })?.message ?? '');
      const lower = `${code} ${message}`.toLowerCase();
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        lower.includes('cancel') ||
        lower.includes('12501')
      ) {
        return;
      }
      setRecordsOpen(true);
      recordsOpenRef.current = true;
      const detail = (code || message).slice(0, 120);
      if (code === 'auth/popup-blocked') {
        setAuthError('Браузер заблокировал окно входа. Разрешите всплывающие окна и попробуйте снова.');
      } else if (message === 'missing-id-token') {
        setAuthError('Google не вернул токен входа. Добавьте SHA-1 в Firebase и обновите google-services.json.');
      } else if (lower.includes('10:') || lower.includes('developer_error')) {
        setAuthError(
          `Ошибка настройки Google Sign-In (SHA-1 или google-services.json). Код: ${detail || '10'}`,
        );
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError('Этот домен не добавлен в Authorized domains в Firebase Authentication.');
      } else {
        setAuthError(
          detail
            ? `Не удалось войти через Google (${detail}).`
            : 'Не удалось войти через Google. Проверьте интернет и попробуйте ещё раз.',
        );
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    try {
      if (isNativeCapacitorApp()) {
        await FirebaseAuthentication.signOut().catch(() => {});
      }
      await signOut(auth);
    } catch {
      setAuthError('Не удалось выйти из аккаунта.');
    }
  }, []);

  const handleUndo = useCallback(() => {
    const renderer = rendererRef.current;
    if (!renderer || renderer.isBusy() || playerMovesRef.current.length === 0) return;
    if (hintMoveTimerRef.current !== null) {
      window.clearTimeout(hintMoveTimerRef.current);
      hintMoveTimerRef.current = null;
    }
    const last = playerMovesRef.current[playerMovesRef.current.length - 1];
    const inv: PuzzleMove =
      last.kind === 'pyraminx'
        ? invertPyraminxMove(last)
        : last.kind === 'skewb'
          ? invertSkewbMove(last)
          : last.kind === 'megaminx'
            ? invertMegaminxMove(last)
            : invertMove(last);
    clearHintText();
    renderer.enqueueMoves([inv], { duration: 0.16, source: 'undo' });
  }, [clearHintText]);

  const handleHint = useCallback(() => {
    const renderer = rendererRef.current;
    if (!renderer || renderer.isBusy()) return;
    if (hintMoveTimerRef.current !== null) {
      window.clearTimeout(hintMoveTimerRef.current);
      hintMoveTimerRef.current = null;
    }

    let nextHint: PuzzleMove | null = null;
    let label = '';
    const s = shapeRef.current;

    if (s === 'pyraminx') {
      nextHint = getNextPyraminxHint(pyrStackRef.current);
      if (nextHint) label = formatPyraminxNotation(nextHint);
    } else if (s === 'skewb') {
      nextHint = getNextSkewbHint(skewbStackRef.current);
      if (nextHint) label = formatSkewbNotation(nextHint);
    } else if (s === 'megaminx') {
      nextHint = getNextMegaminxHint(megaminxStackRef.current);
      if (nextHint) label = formatMegaminxNotation(nextHint);
    } else {
      nextHint = getNextHintMove(cubeStackRef.current, sizeRef.current, s);
      if (nextHint) label = formatMoveNotation(nextHint, sizeRef.current, s);
    }

    if (!nextHint) return;
    const moveToRun = nextHint;
    setHintText(`Подсказка: ${label}`);
    clearHintText(1900);
    renderer.highlightLayer(moveToRun);
    hintMoveTimerRef.current = window.setTimeout(() => {
      hintMoveTimerRef.current = null;
      if (rendererRef.current && !rendererRef.current.isBusy() && phaseRef.current === 'playing') {
        rendererRef.current.enqueueMoves([moveToRun], { duration: 0.42, source: 'hint' });
      }
    }, 260);
  }, [clearHintText]);

  const handleNotationMove = useCallback((notation: string) => {
    const renderer = rendererRef.current;
    if (!renderer || renderer.isBusy() || phaseRef.current !== 'playing') return;
    const s = shapeRef.current;

    if (s === 'pyraminx') {
      const move = parsePyraminxNotation(notation);
      if (!move) return;
      renderer.enqueueMoves([move], { duration: 0.2, source: 'player' });
      return;
    }
    if (s === 'skewb') {
      const move = parseSkewbNotation(notation);
      if (!move) return;
      renderer.enqueueMoves([move], { duration: 0.22, source: 'player' });
      return;
    }
    if (s === 'megaminx') {
      const move = parseMegaminxNotation(notation);
      if (!move) return;
      renderer.enqueueMoves([move], { duration: 0.2, source: 'player' });
      return;
    }

    const move = parseMoveNotation(notation, sizeRef.current, s);
    if (!move) return;
    renderer.enqueueMoves([move], { duration: move.quarterTurns === 2 ? 0.22 : 0.19, source: 'player' });
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      saveMuted(next);
      if (audioRef.current) audioRef.current.muted = next;
      return next;
    });
  }, []);

  const handleSelectTheme = useCallback((nextTheme: ThemeId) => {
    setThemeId(nextTheme);
    saveThemeId(nextTheme);
    rendererRef.current?.setTheme(nextTheme);
  }, []);

  const handleSelectSkin = useCallback((nextSkin: SkinId) => {
    setSkinId(nextSkin);
    saveSkinId(nextSkin);
    audioRef.current?.setSkin(nextSkin);
    rendererRef.current?.setSkin(nextSkin);
  }, []);

  const handleZoomIn = useCallback(() => rendererRef.current?.zoomBy(0.84), []);
  const handleZoomOut = useCallback(() => rendererRef.current?.zoomBy(1.19), []);

  const handleSelectSize = useCallback(
    (nextSize: CubeSize) => {
      if (shapeRef.current === 'cube' && nextSize === sizeRef.current) return;
      handleResetPuzzle('cube', nextSize);
    },
    [handleResetPuzzle],
  );

  const handleSelectShape = useCallback(
    (nextShape: PuzzleShape) => {
      if (nextShape === shapeRef.current) return;
      handleResetPuzzle(nextShape, sizeRef.current);
    },
    [handleResetPuzzle],
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && phaseRef.current === 'playing') {
          e.preventDefault();
          handleUndo();
        }
        return;
      }

      const key = e.key.toLowerCase();

      if (recordsOpenRef.current) {
        if (key === 'escape') {
          e.preventDefault();
          handleCloseRecords();
        }
        return;
      }

      if (phaseRef.current === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStart();
        }
        return;
      }

      if (phaseRef.current === 'gameover') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handlePlayAgain();
        }
        return;
      }

      if (key === 'escape' || key === 'p') {
        e.preventDefault();
        if (phaseRef.current === 'playing') handlePause();
        else if (phaseRef.current === 'paused') handleResume();
        return;
      }

      if (key === 'm') {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      if (phaseRef.current !== 'playing') return;

      if (key === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (key === 'h') {
        e.preventDefault();
        handleHint();
        return;
      }
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomIn();
        return;
      }
      if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        handleZoomOut();
        return;
      }

      if (shapeRef.current === 'pyraminx') {
        const pyrMap: Record<string, string> = { u: 'U', f: 'F', r: 'R', l: 'L' };
        if (pyrMap[key]) {
          e.preventDefault();
          handleNotationMove(e.shiftKey ? `${pyrMap[key]}'` : pyrMap[key]);
        }
        return;
      }

      if (shapeRef.current === 'skewb') {
        const skMap: Record<string, string> = { r: 'UFR', l: 'UFL', u: 'UBR', b: 'UBL' };
        if (skMap[key]) {
          e.preventDefault();
          handleNotationMove(e.shiftKey ? `${skMap[key]}'` : skMap[key]);
        }
        return;
      }

      if (shapeRef.current === 'megaminx') {
        const megaMap: Record<string, string> = { u: 'U', f: 'F', r: 'R', l: 'L', d: 'D' };
        if (megaMap[key]) {
          e.preventDefault();
          handleNotationMove(e.shiftKey ? `${megaMap[key]}'` : megaMap[key]);
        }
        return;
      }

      const faceMap: Record<string, string> = { r: 'R', l: 'L', u: 'U', d: 'D', f: 'F', b: 'B' };
      if (faceMap[key]) {
        e.preventDefault();
        const notation = e.shiftKey ? `${faceMap[key]}'` : faceMap[key];
        handleNotationMove(notation);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleCloseRecords,
    handleHint,
    handleNotationMove,
    handlePause,
    handlePlayAgain,
    handleResume,
    handleStart,
    handleToggleMute,
    handleUndo,
    handleZoomIn,
    handleZoomOut,
  ]);

  const currentBest = bestRecords[getRecordKey(shape, size)] ?? null;
  const activeLabel = getPuzzleDisplayLabel(shape, size);
  const activeTheme = getThemeById(themeId);
  const accountSummary: AuthAccountSummary | null = firebaseUser
    ? {
        uid: firebaseUser.uid,
        displayName: firebaseUser.displayName || 'Игрок',
        email: firebaseUser.email || '',
        photoURL: firebaseUser.photoURL || '',
      }
    : null;

  return (
    <main
      className="relative w-full h-full overflow-hidden"
      style={{ backgroundColor: activeTheme.bgHex }}
    >
      <div
        ref={mountRef}
        data-testid="cube-canvas-container"
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {contextLost && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#1e2430] p-6 text-center">
          <div className="max-w-xs bg-[#1c222e] border border-[#364154] rounded-xl p-6 shadow-md">
            <h2 className="text-lg font-bold text-[#f8fafc] mb-2">Контекст 3D потерян</h2>
            <p className="text-sm text-[#a3b1c6] mb-4">
              Перезагрузите страницу, чтобы восстановить отображение головоломки.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#2563eb] text-white text-sm font-semibold cursor-pointer"
            >
              Обновить
            </button>
          </div>
        </div>
      )}

      {phase === 'title' && (
        <TitleScreen
          shape={shape}
          size={size}
          themeId={themeId}
          skinId={skinId}
          best={currentBest}
          label={activeLabel}
          account={accountSummary}
          authLoading={authLoading}
          onStart={handleStart}
          onOpenRecords={handleOpenRecords}
          onSignIn={() => {
            void handleSignIn();
          }}
          onSelectShape={handleSelectShape}
          onSelectSize={handleSelectSize}
          onSelectTheme={handleSelectTheme}
          onSelectSkin={handleSelectSkin}
        />
      )}

      {(phase === 'playing' || phase === 'paused' || phase === 'gameover') && (
        <CubeHud
          timerRef={timerElRef}
          moves={moves}
          label={activeLabel}
          themeId={themeId}
          best={currentBest}
          muted={muted}
          isScrambled={isScrambled}
          hintText={hintText}
          onToggleMute={handleToggleMute}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onResetCamera={() => rendererRef.current?.resetCamera()}
          onOpenRecords={handleOpenRecords}
          onPause={handlePause}
        />
      )}

      {phase === 'playing' && (
        <ControlDock
          shape={shape}
          size={size}
          label={activeLabel}
          themeId={themeId}
          skinId={skinId}
          canUndo={canUndo}
          canHint={canHint}
          busy={busy}
          onSelectShape={handleSelectShape}
          onSelectSize={handleSelectSize}
          onSelectTheme={handleSelectTheme}
          onSelectSkin={handleSelectSkin}
          onScramble={handleScramble}
          onUndo={handleUndo}
          onHint={handleHint}
          onReset={() => handleResetPuzzle(shape, size)}
          onNotationMove={handleNotationMove}
        />
      )}

      {phase === 'paused' && (
        <StatusModal
          mode="paused"
          onResume={handleResume}
          onOpenRecords={handleOpenRecords}
          onPlayAgain={handlePlayAgain}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {phase === 'gameover' && (
        <StatusModal
          mode="victory"
          snapshot={victorySnapshot}
          onOpenRecords={handleOpenRecords}
          onPlayAgain={handlePlayAgain}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {recordsOpen && (
        <RecordsModal
          history={solveHistory}
          initialKey={getRecordKey(shape, size)}
          highlightEntryId={lastEntryId}
          account={accountSummary}
          authLoading={authLoading}
          syncing={cloudSyncing}
          authError={authError}
          onSignIn={() => {
            void handleSignIn();
          }}
          onSignOut={() => {
            void handleSignOut();
          }}
          onClose={handleCloseRecords}
          onClear={handleClearRecords}
        />
      )}
    </main>
  );
}
