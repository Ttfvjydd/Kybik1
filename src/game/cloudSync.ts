import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ALL_RECORD_MODES, SolveHistoryMap, SolveRecordEntry } from './records';
import { BestRecordsMap, RecordKey } from './types';
import {
  UserPreferences,
  VALID_RECORD_KEYS,
  deriveBestRecordsFromHistory,
  mergeSolveHistories,
  sanitizeDisplayName,
  sanitizePhotoUrl,
  sanitizeSolveEntry,
  sanitizeUserPreferences,
} from './cloudMerge';

export type { UserPreferences } from './cloudMerge';

export async function syncUserDataOnSignIn(
  user: User,
  localPrefs: UserPreferences,
  localHistory: SolveHistoryMap,
): Promise<{
  preferences: UserPreferences;
  history: SolveHistoryMap;
  bestRecords: BestRecordsMap;
}> {
  const uid = user.uid;
  const profilePath = `users/${uid}`;
  const solvesPath = `users/${uid}/solves`;
  const profileRef = doc(db, 'users', uid);

  let preferences = sanitizeUserPreferences(localPrefs);
  let profileExists = false;

  try {
    const profileSnap = await getDoc(profileRef);
    if (profileSnap.exists()) {
      profileExists = true;
      const data = profileSnap.data() as Partial<UserPreferences>;
      preferences = sanitizeUserPreferences(data);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  const displayName = sanitizeDisplayName(user.displayName);
  const photoURL = sanitizePhotoUrl(user.photoURL);

  if (!profileExists) {
    try {
      await setDoc(profileRef, {
        ownerId: uid,
        displayName,
        photoURL,
        themeId: preferences.themeId,
        skinId: preferences.skinId,
        puzzleShape: preferences.puzzleShape,
        muted: preferences.muted,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, profilePath);
    }
  } else {
    try {
      await updateDoc(profileRef, {
        displayName,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, profilePath);
    }
  }

  const cloudHistory: SolveHistoryMap = {};
  try {
    const q = query(collection(db, solvesPath), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const key = data.recordKey as RecordKey;
      if (!VALID_RECORD_KEYS.has(key)) return;
      const entry = sanitizeSolveEntry({
        id: docSnap.id,
        recordKey: key,
        timeMs: Number(data.timeMs),
        moves: Number(data.moves),
        dateIso: typeof data.dateIso === 'string' ? data.dateIso : '',
      });
      if (!cloudHistory[key]) cloudHistory[key] = [];
      cloudHistory[key]!.push(entry);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, solvesPath);
  }

  const { merged, toUpload } = mergeSolveHistories(localHistory, cloudHistory);

  const keepIds = new Set<string>();
  for (const mode of ALL_RECORD_MODES) {
    for (const item of merged[mode.key] ?? []) keepIds.add(item.id);
  }
  const filteredUploads = toUpload.filter((item) => keepIds.has(item.id)).slice(0, 50);

  if (filteredUploads.length > 0) {
    try {
      const batch = writeBatch(db);
      for (const item of filteredUploads) {
        const clean = sanitizeSolveEntry(item);
        const ref = doc(db, 'users', uid, 'solves', clean.id);
        batch.set(ref, {
          ownerId: uid,
          recordKey: clean.recordKey,
          timeMs: clean.timeMs,
          moves: clean.moves,
          dateIso: clean.dateIso,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, solvesPath);
    }
  }

  return {
    preferences,
    history: merged,
    bestRecords: deriveBestRecordsFromHistory(merged),
  };
}

export async function pushSolveToCloud(uid: string, entry: SolveRecordEntry): Promise<void> {
  const clean = sanitizeSolveEntry(entry);
  const path = `users/${uid}/solves/${clean.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'solves', clean.id), {
      ownerId: uid,
      recordKey: clean.recordKey,
      timeMs: clean.timeMs,
      moves: clean.moves,
      dateIso: clean.dateIso,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function pushPreferencesToCloud(uid: string, prefs: UserPreferences): Promise<void> {
  const clean = sanitizeUserPreferences(prefs);
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      themeId: clean.themeId,
      skinId: clean.skinId,
      puzzleShape: clean.puzzleShape,
      muted: clean.muted,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudSolves(uid: string, recordKey?: RecordKey): Promise<void> {
  const solvesPath = `users/${uid}/solves`;
  try {
    const q = recordKey
      ? query(
          collection(db, solvesPath),
          where('ownerId', '==', uid),
          where('recordKey', '==', recordKey),
          limit(100),
        )
      : query(collection(db, solvesPath), where('ownerId', '==', uid), limit(100));

    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.forEach((docSnap) => batch.delete(docSnap.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, solvesPath);
  }
}
