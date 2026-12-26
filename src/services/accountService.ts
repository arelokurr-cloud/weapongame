import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_SAVE,
  deriveInitialDisplayName,
  EMAIL_MAX,
  type ElementArenaSave,
  isValidUid,
  mergeSaves,
  sanitizeSave,
  SAVE_STORAGE_KEY,
  savesEqual,
  validateDisplayName,
} from '../utils/saveData';

export interface AccountProfile {
  uid: string;
  displayName: string;
  email: string;
  save: ElementArenaSave;
}

export function readLocalSave(): ElementArenaSave {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, w: [0, 0, 0, 0] };
    return sanitizeSave(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SAVE, w: [0, 0, 0, 0] };
  }
}

export function writeLocalSave(save: ElementArenaSave): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(sanitizeSave(save)));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export async function ensureUserAccount(
  user: User,
  localSave: ElementArenaSave,
): Promise<AccountProfile> {
  const uid = user.uid;
  if (!isValidUid(uid)) {
    throw new Error('Geçersiz kullanıcı kimliği.');
  }

  const profilePath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;
  const savePath = `users/${uid}/save/progress`;

  const profileRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'info');
  const saveRef = doc(db, 'users', uid, 'save', 'progress');

  let profileSnap;
  let privateSnap;
  let saveSnap;

  try {
    [profileSnap, privateSnap, saveSnap] = await Promise.all([
      getDoc(profileRef),
      getDoc(privateRef),
      getDoc(saveRef),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  const safeEmail = (user.email || '').trim().slice(0, EMAIL_MAX);
  const cleanLocal = sanitizeSave(localSave);

  if (!profileSnap.exists() || !privateSnap.exists() || !saveSnap.exists()) {
    const batch = writeBatch(db);
    const initialName = profileSnap.exists()
      ? String(profileSnap.data().displayName || deriveInitialDisplayName(user.displayName, safeEmail))
      : deriveInitialDisplayName(user.displayName, safeEmail);

    const existingCloudSave = saveSnap.exists()
      ? sanitizeSave(saveSnap.data())
      : { ...DEFAULT_SAVE, w: [0, 0, 0, 0] as [number, number, number, number] };
    const mergedSave = mergeSaves(cleanLocal, existingCloudSave);

    if (!profileSnap.exists()) {
      batch.set(profileRef, {
        uid,
        displayName: initialName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (!privateSnap.exists() && safeEmail.length >= 3) {
      batch.set(privateRef, {
        uid,
        email: safeEmail,
        updatedAt: serverTimestamp(),
      });
    }

    if (!saveSnap.exists()) {
      batch.set(saveRef, {
        uid,
        ...mergedSave,
        updatedAt: serverTimestamp(),
      });
    } else if (!savesEqual(mergedSave, existingCloudSave)) {
      batch.update(saveRef, {
        ...mergedSave,
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, profilePath);
    }

    writeLocalSave(mergedSave);
    return {
      uid,
      displayName: initialName,
      email: safeEmail,
      save: mergedSave,
    };
  }

  const cloudSave = sanitizeSave(saveSnap.data());
  const mergedSave = mergeSaves(cleanLocal, cloudSave);
  if (!savesEqual(mergedSave, cloudSave)) {
    try {
      await updateDoc(saveRef, {
        ...mergedSave,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, savePath);
    }
  }

  const storedEmail = String(privateSnap.data().email || safeEmail);
  if (safeEmail.length >= 3 && storedEmail !== safeEmail) {
    try {
      await updateDoc(privateRef, {
        email: safeEmail,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, privatePath);
    }
  }

  writeLocalSave(mergedSave);
  return {
    uid,
    displayName: String(profileSnap.data().displayName || deriveInitialDisplayName(user.displayName, safeEmail)),
    email: safeEmail || storedEmail,
    save: mergedSave,
  };
}

export async function updateAccountDisplayName(uid: string, rawName: string): Promise<string> {
  const checked = validateDisplayName(rawName);
  if (!checked.valid) {
    throw new Error(checked.error || 'Geçersiz oyuncu adı.');
  }
  const profilePath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: checked.value,
      updatedAt: serverTimestamp(),
    });
    return checked.value;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, profilePath);
  }
}

export async function syncGameSave(uid: string, rawSave: unknown): Promise<ElementArenaSave> {
  const clean = sanitizeSave(rawSave);
  writeLocalSave(clean);
  const savePath = `users/${uid}/save/progress`;
  const saveRef = doc(db, 'users', uid, 'save', 'progress');
  try {
    await updateDoc(saveRef, {
      ...clean,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    try {
      await setDoc(saveRef, {
        uid,
        ...clean,
        updatedAt: serverTimestamp(),
      });
      return clean;
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.WRITE, savePath);
    }
  }
}
