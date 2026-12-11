import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously, signOut, onAuthStateChanged, User } from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { BrandSettings, SavedTemplate } from '../types';

const firebaseConfig = {
  apiKey: "AIzaSyArM9kjAleuBPMlE_ZZLu8VF2d_rGiQorE",
  authDomain: "app-easy-mailmkt.firebaseapp.com",
  projectId: "app-easy-mailmkt",
  storageBucket: "app-easy-mailmkt.firebasestorage.app",
  messagingSenderId: "398639140427",
  appId: "1:398639140427:web:d00af1d2d604cd570347ce",
  measurementId: "G-KD4L1DWZ0C"
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const auth = getAuth(app);
export const db = getFirestore(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirebaseConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firebase offline: verifique a conexão ou configuração.');
      return false;
    }
    // Se retornou permission-denied, a rede está conectada; apenas falta auth ou regra
    return true;
  }
}

export async function ensureFirebaseAnonymousSession(): Promise<{ ok: boolean; errorCode?: string }> {
  try {
    if (auth.currentUser) {
      return { ok: true };
    }
    await signInAnonymously(auth);
    return { ok: true };
  } catch (err: any) {
    const code = err?.code || err?.message || 'unknown';
    console.warn('Firebase Anonymous Auth aviso:', code);
    return { ok: false, errorCode: code };
  }
}

export async function signOutFirebase(): Promise<void> {
  try {
    await signOut(auth);
  } catch (err) {
    console.warn('Erro ao encerrar sessão Firebase:', err);
  }
}

export function subscribeFirebaseAuth(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

function toMillis(val: any): number {
  if (!val) return Date.now();
  if (typeof val === 'number') return val;
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val.toMillis === 'function') return val.toMillis();
  return Date.now();
}

function sanitizeId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned.length > 0 ? cleaned.slice(0, 120) : 'id_' + Math.random().toString(36).slice(2, 10);
}

// Verifica se o documento cabe com segurança no limite de 1MB do Firestore
function estimateByteSize(obj: unknown): number {
  try {
    return new Blob([JSON.stringify(obj)]).size;
  } catch {
    return JSON.stringify(obj).length;
  }
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(item => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (v !== undefined) {
        result[k] = stripUndefined(v);
      }
    }
    return result as T;
  }
  return value;
}

export async function fetchBrandsFromCloud(): Promise<BrandSettings[]> {
  if (!auth.currentUser) return [];
  const path = 'brands';
  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map(d => {
      const data = d.data();
      return {
        id: data.id || d.id,
        name: data.name || 'Sem Nome',
        slogan: data.slogan || '',
        logoUrl: data.logoUrl || '',
        logoWidth: typeof data.logoWidth === 'number' ? data.logoWidth : 160,
        headerType: data.headerType === 'banner' ? 'banner' : data.headerType === 'bannerGif' ? 'bannerGif' : 'logo',
        bannerUrl: data.bannerUrl || '',
        bannerGifUrl: data.bannerGifUrl || '',
        bannerRounded: data.bannerRounded !== false,
        primaryColor: data.primaryColor || '#00E6A8',
        secondaryColor: data.secondaryColor || '#00CFFF',
        fontFamily: data.fontFamily || 'Plus Jakarta Sans',
        customFont: data.customFont || '',
        social: data.social || { instagram: '', facebook: '', tiktok: '', website: '' }
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertBrandToCloud(brand: BrandSettings, existingCloudIds: Set<string>): Promise<void> {
  if (!auth.currentUser) throw new Error('AUTH_REQUIRED');
  const safeId = sanitizeId(brand.id);
  const path = `brands/${safeId}`;
  const cleanName = (brand.name || '').trim().slice(0, 120) || 'Cliente sem nome';
  const payload: Record<string, any> = stripUndefined({
    id: safeId,
    name: cleanName,
    slogan: (brand.slogan || '').slice(0, 200),
    logoUrl: brand.logoUrl || '',
    logoWidth: typeof brand.logoWidth === 'number' ? brand.logoWidth : 160,
    headerType: brand.headerType === 'banner' ? 'banner' : brand.headerType === 'bannerGif' ? 'bannerGif' : 'logo',
    bannerUrl: brand.bannerUrl || '',
    bannerGifUrl: brand.bannerGifUrl || '',
    bannerRounded: brand.bannerRounded !== false,
    primaryColor: (brand.primaryColor || '#00E6A8').slice(0, 32),
    secondaryColor: (brand.secondaryColor || '#00CFFF').slice(0, 32),
    fontFamily: (brand.fontFamily || 'Plus Jakarta Sans').slice(0, 80),
    customFont: (brand.customFont || '').slice(0, 160),
    social: brand.social || { instagram: '', facebook: '', tiktok: '', website: '' },
    updatedAt: serverTimestamp()
  });

  if (estimateByteSize(payload) > 900_000) {
    throw new Error('PAYLOAD_TOO_LARGE');
  }

  try {
    const docRef = doc(db, 'brands', safeId);
    if (existingCloudIds.has(safeId)) {
      await updateDoc(docRef, payload);
    } else {
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const existingData = snap.data();
        await updateDoc(docRef, existingData?.createdAt ? payload : { ...payload, createdAt: serverTimestamp() });
      } else {
        await setDoc(docRef, { ...payload, createdAt: serverTimestamp() });
      }
      existingCloudIds.add(safeId);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBrandFromCloud(brandId: string): Promise<void> {
  if (!auth.currentUser) throw new Error('AUTH_REQUIRED');
  const safeId = sanitizeId(brandId);
  const path = `brands/${safeId}`;
  try {
    await deleteDoc(doc(db, 'brands', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchTemplatesFromCloud(): Promise<SavedTemplate[]> {
  if (!auth.currentUser) return [];
  const path = 'templates';
  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map(d => {
      const data = d.data();
      return {
        id: data.id || d.id,
        name: data.name || 'Sem Título',
        clientId: data.clientId || 'default',
        status: data.status === 'ready' ? 'ready' : 'draft',
        subject: data.subject || '',
        templateBgColor: data.templateBgColor || '#f4f4f4',
        blocks: Array.isArray(data.blocks) ? data.blocks : [],
        createdAt: toMillis(data.createdAt),
        updatedAt: toMillis(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertTemplateToCloud(template: SavedTemplate, existingCloudIds: Set<string>): Promise<void> {
  if (!auth.currentUser) throw new Error('AUTH_REQUIRED');
  const safeId = sanitizeId(template.id);
  const safeClientId = sanitizeId(template.clientId || 'default');
  const path = `templates/${safeId}`;
  const payload: Record<string, any> = stripUndefined({
    id: safeId,
    name: (template.name || 'Sem Título').slice(0, 160),
    clientId: safeClientId,
    status: template.status === 'ready' ? 'ready' : 'draft',
    subject: (template.subject || '').slice(0, 240),
    templateBgColor: (template.templateBgColor || '#f4f4f4').slice(0, 32),
    blocks: (template.blocks || []).slice(0, 50),
    updatedAt: serverTimestamp(),
  });

  if (estimateByteSize(payload) > 900_000) {
    throw new Error('PAYLOAD_TOO_LARGE');
  }

  try {
    const docRef = doc(db, 'templates', safeId);
    if (existingCloudIds.has(safeId)) {
      await updateDoc(docRef, payload);
    } else {
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const existingData = snap.data();
        await updateDoc(docRef, existingData?.createdAt ? payload : { ...payload, createdAt: serverTimestamp() });
      } else {
        await setDoc(docRef, { ...payload, createdAt: serverTimestamp() });
      }
      existingCloudIds.add(safeId);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTemplateFromCloud(templateId: string): Promise<void> {
  if (!auth.currentUser) throw new Error('AUTH_REQUIRED');
  const safeId = sanitizeId(templateId);
  const path = `templates/${safeId}`;
  try {
    await deleteDoc(doc(db, 'templates', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
