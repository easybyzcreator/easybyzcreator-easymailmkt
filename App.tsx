import React, { useState, useRef, useEffect, useCallback } from 'react';
import { AppState, BrandSettings, SavedTemplate, TemplateStatus } from './types';
import { generateEmailHtml, generatePreviewParts, generatePreviewShellHtml } from './utils/templateGenerator';
import Editor from './components/Editor';
import Footer from './components/Footer';
import { saveAppState, loadAppState } from './services/dbService';
import {
  ensureFirebaseAnonymousSession,
  signOutFirebase,
  testFirebaseConnection,
  fetchBrandsFromCloud,
  fetchTemplatesFromCloud,
  upsertBrandToCloud,
  upsertTemplateToCloud,
  deleteBrandFromCloud,
  deleteTemplateFromCloud
} from './services/firebaseService';

const ACCESS_PIN = (import.meta as any).env?.VITE_ACCESS_PIN || '1306';

const DEFAULT_BRAND: BrandSettings = {
  id: 'default',
  name: 'Minha Marca',
  slogan: '',
  logoUrl: 'https://i.ibb.co/H3YgGbD/patitour-2026-01-27-T100554-149.png',
  logoWidth: 160,
  headerType: 'logo',
  bannerUrl: '',
  bannerGifUrl: '',
  bannerRounded: true,
  primaryColor: '#00E6A8',
  secondaryColor: '#00CFFF',
  fontFamily: 'Plus Jakarta Sans',
  customFont: '',
  social: { instagram: '', facebook: '', tiktok: '', whatsapp: '', youtube: '', linkedin: '', spotify: '', website: '' }
};

const INITIAL_BLOCKS = [
  {
    id: '1',
    type: 'text' as const,
    title: 'Bem-vindo ao Futuro do Marketing',
    content: 'Crie campanhas incríveis em minutos usando blocos visuais, cards coloridos, GIFs animados e sua identidade de marca.',
    fontSize: '16',
    fontColor: '#333333',
    textAlign: 'left' as const,
    paddingTop: 20,
    paddingBottom: 20
  },
  {
    id: '2',
    type: 'button' as const,
    buttonText: 'Começar Agora',
    url: 'https://easymailmkt.com',
    textAlign: 'center' as const,
    paddingTop: 24,
    paddingBottom: 24
  }
];

const App: React.FC = () => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const cloudBrandIdsRef = useRef<Set<string>>(new Set());
  const cloudTemplateIdsRef = useRef<Set<string>>(new Set());

  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [saveAsCopyMode, setSaveAsCopyMode] = useState(false);
  const [saveNameInput, setSaveNameInput] = useState('');
  const [saveStatusInput, setSaveStatusInput] = useState<TemplateStatus>('draft');
  const [saveClientInput, setSaveClientInput] = useState('default');

  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [editingTemplateName, setEditingTemplateName] = useState('');
  const [editingTemplateClientId, setEditingTemplateClientId] = useState('default');
  const [confirmDeleteTemplateId, setConfirmDeleteTemplateId] = useState<string | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const skipNextAutoSaveRef = useRef(true);

  const [galleryStatusFilter, setGalleryStatusFilter] = useState<'all' | TemplateStatus>('all');
  const [galleryClientFilter, setGalleryClientFilter] = useState<string>('all');
  const [gallerySearch, setGallerySearch] = useState('');

  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');
  const [editorTab, setEditorTab] = useState<'blocks' | 'brand'>('blocks');
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const previewShellRef = useRef<string | null>(null);
  const [isLoadingDB, setIsLoadingDB] = useState(true);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'ok' | 'warn' } | null>(null);
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudSetupHint, setCloudSetupHint] = useState<string | null>(null);

  // Controle de acesso simplificado por senha (padrão 1306)
  const [isAuthorized, setIsAuthorized] = useState(() => localStorage.getItem('easy_mailmkt_logged') === 'true');
  const [loginPin, setLoginPin] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [state, setState] = useState<AppState>({
    activeBrandId: 'default',
    activeTemplateId: null,
    activeTemplateName: 'Sem título',
    activeTemplateStatus: 'draft',
    brands: [DEFAULT_BRAND],
    blocks: INITIAL_BLOCKS,
    social: { instagram: '', facebook: '', tiktok: '', whatsapp: '', youtube: '', linkedin: '', spotify: '', website: '' },
    subject: 'Sua Nova Campanha está Pronta!',
    previewMode: 'light',
    templateBgColor: '#f4f4f4',
    savedTemplates: []
  });

  const showToast = useCallback((text: string, type: 'ok' | 'warn' = 'ok') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(prev => (prev?.text === text ? null : prev));
    }, 3800);
  }, []);

  const syncFromCloud = useCallback(async () => {
    const authRes = await ensureFirebaseAnonymousSession();
    if (!authRes.ok) {
      if (authRes.errorCode === 'auth/operation-not-allowed' || authRes.errorCode === 'auth/admin-restricted-operation') {
        setCloudSetupHint('Ative o login Anônimo no Firebase Console (Authentication → Sign-in method → Anônimo) e cole as regras do Firestore para sincronizar entre dispositivos.');
      }
      setCloudReady(false);
      return;
    }

    await testFirebaseConnection();

    try {
      const [cloudBrands, cloudTemplates] = await Promise.all([
        fetchBrandsFromCloud(),
        fetchTemplatesFromCloud()
      ]);

      cloudBrandIdsRef.current = new Set(cloudBrands.map(b => b.id));
      cloudTemplateIdsRef.current = new Set(cloudTemplates.map(t => t.id));
      setCloudReady(true);
      setCloudSetupHint(null);

      setState(prev => {
        const mergedBrandsMap = new Map<string, BrandSettings>();
        prev.brands.forEach(b => mergedBrandsMap.set(b.id, b));
        cloudBrands.forEach(b => mergedBrandsMap.set(b.id, b));
        const mergedBrands = Array.from(mergedBrandsMap.values());

        const mergedTemplatesMap = new Map<string, SavedTemplate>();
        prev.savedTemplates.forEach(t => mergedTemplatesMap.set(t.id, t));
        cloudTemplates.forEach(t => mergedTemplatesMap.set(t.id, t));
        const mergedTemplates = Array.from(mergedTemplatesMap.values()).sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));

        const activeBrand = mergedBrands.find(b => b.id === prev.activeBrandId) || mergedBrands[0] || DEFAULT_BRAND;

        return {
          ...prev,
          brands: mergedBrands.length > 0 ? mergedBrands : [DEFAULT_BRAND],
          activeBrandId: activeBrand.id,
          social: activeBrand.social || prev.social,
          savedTemplates: mergedTemplates
        };
      });
    } catch (err: any) {
      setCloudReady(false);
      if (String(err?.message || '').includes('Missing or insufficient permissions')) {
        setCloudSetupHint('Publique as regras de segurança do Firestore no Console do Firebase para liberar a sincronização na nuvem.');
      }
    }
  }, []);

  // Carregamento inicial do cache local + sincronização com Firebase
  useEffect(() => {
    const initStorage = async () => {
      const saved = await loadAppState();
      if (saved) {
        const normalizedTemplates: SavedTemplate[] = (saved.savedTemplates || []).map((t: any) => ({
          ...t,
          clientId: t.clientId || 'default',
          status: t.status === 'ready' ? 'ready' : 'draft',
          updatedAt: t.updatedAt || t.createdAt || Date.now()
        }));
        skipNextAutoSaveRef.current = true;
        setState(prev => ({
          ...prev,
          ...saved,
          activeTemplateId: saved.activeTemplateId ?? null,
          activeTemplateName: saved.activeTemplateName || 'Sem título',
          activeTemplateStatus: saved.activeTemplateStatus === 'ready' ? 'ready' : 'draft',
          savedTemplates: normalizedTemplates,
          previewMode: saved.previewMode || 'light',
          templateBgColor: saved.templateBgColor || '#f4f4f4'
        }));
      }
      setIsLoadingDB(false);

      if (localStorage.getItem('easy_mailmkt_logged') === 'true') {
        syncFromCloud();
      }
    };
    initStorage();
  }, [syncFromCloud]);

  // Salvamento automático local (IndexedDB)
  useEffect(() => {
    if (!isLoadingDB) {
      saveAppState(state);
    }
  }, [state, isLoadingDB]);

  // Sincronização automática debounced da marca/pasta ativa com Firebase
  useEffect(() => {
    if (isLoadingDB || !isAuthorized || !cloudReady) return;
    const activeBrand = state.brands.find(b => b.id === state.activeBrandId);
    if (!activeBrand) return;

    const timer = setTimeout(() => {
      upsertBrandToCloud(
        { ...activeBrand, name: activeBrand.name.trim() || 'Cliente sem nome', social: state.social },
        cloudBrandIdsRef.current
      )
        .then(() => {
          setCloudSetupHint(null);
        })
        .catch((err: any) => {
          if (String(err?.message || '').includes('Missing or insufficient permissions')) {
            setCloudSetupHint('As regras do Firestore bloquearam a gravação. Cole e publique as regras atualizadas em Firestore Database → Rules no Firebase Console.');
          }
        });
    }, 1400);

    return () => clearTimeout(timer);
  }, [state.brands, state.activeBrandId, state.social, isLoadingDB, isAuthorized, cloudReady]);

  const latestStateRef = useRef(state);
  useEffect(() => {
    latestStateRef.current = state;
  }, [state]);

  // Auto-save contínuo enquanto cria/edita (cria rascunho automático se ainda não houver um ID salvo)
  useEffect(() => {
    if (isLoadingDB) return;
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }

    setAutoSaveStatus('saving');
    const timer = setTimeout(() => {
      const current = latestStateRef.current;
      const now = Date.now();
      const existing = current.activeTemplateId
        ? current.savedTemplates.find(t => t.id === current.activeTemplateId)
        : undefined;

      const templateId = existing
        ? existing.id
        : current.activeTemplateId || 'tpl_' + Math.random().toString(36).slice(2, 11);

      const autoName =
        current.activeTemplateName &&
        current.activeTemplateName !== 'Sem título' &&
        current.activeTemplateName !== 'Novo Rascunho'
          ? current.activeTemplateName
          : existing?.name || current.subject?.trim() || 'Rascunho automático';

      const savedDraft: SavedTemplate = {
        id: templateId,
        name: autoName,
        clientId: current.activeBrandId,
        status: current.activeTemplateStatus || 'draft',
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        subject: current.subject,
        blocks: [...current.blocks],
        templateBgColor: current.templateBgColor
      };

      setState(prev => {
        const hasMatch = prev.savedTemplates.some(t => t.id === templateId);
        return {
          ...prev,
          activeTemplateId: templateId,
          activeTemplateName: autoName,
          activeTemplateStatus: savedDraft.status,
          savedTemplates: hasMatch
            ? prev.savedTemplates.map(t => (t.id === templateId ? savedDraft : t))
            : [savedDraft, ...prev.savedTemplates]
        };
      });

      setAutoSaveStatus('saved');

      if (cloudReady) {
        upsertTemplateToCloud(savedDraft, cloudTemplateIdsRef.current).catch(() => {});
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [state.blocks, state.subject, state.templateBgColor, state.activeBrandId, state.activeTemplateName, state.activeTemplateStatus, isLoadingDB]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (loginPin.trim() !== ACCESS_PIN) {
      setLoginError('Senha incorreta. Tente novamente.');
      return;
    }

    setIsLoggingIn(true);
    localStorage.setItem('easy_mailmkt_logged', 'true');
    setIsAuthorized(true);
    await syncFromCloud();
    setIsLoggingIn(false);
  };

  const handleLogout = async () => {
    if (window.confirm('Deseja sair do portal?')) {
      localStorage.removeItem('easy_mailmkt_logged');
      await signOutFirebase();
      setCloudReady(false);
      setIsAuthorized(false);
      setLoginPin('');
    }
  };

  const scrollToBlock = useCallback((id: string) => {
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage({ type: 'SCROLL_TO_BLOCK', id }, '*');
    }
  }, []);

  const pushPreviewUpdate = useCallback(() => {
    if (!iframeRef.current || !iframeRef.current.contentWindow) return;
    const parts = generatePreviewParts(state);
    iframeRef.current.contentWindow.postMessage({ type: 'UPDATE_PREVIEW', ...parts }, '*');
  }, [state]);

  // Atualiza o iframe sem recarregar o documento (mantém posição de rolagem estável)
  useEffect(() => {
    if (!isLoadingDB && isAuthorized) {
      pushPreviewUpdate();
    }
  }, [state.brands, state.activeBrandId, state.blocks, state.social, state.templateBgColor, isLoadingDB, isAuthorized, pushPreviewUpdate]);

  // Escuta cliques nos blocos dentro do preview à direita e foca suavemente o bloco à esquerda
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'PREVIEW_BLOCK_CLICKED' && event.data.id) {
        const blockId = String(event.data.id);
        setEditorTab('blocks');
        setSelectedBlockId(blockId);
        requestAnimationFrame(() => {
          setTimeout(() => {
            const el = document.getElementById(`editor-block-${blockId}`);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
          }, 50);
        });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  if (!previewShellRef.current) {
    previewShellRef.current = generatePreviewShellHtml(state);
  }

  const copyForGmail = async () => {
    try {
      const html = generateEmailHtml(state);
      const blobHtml = new Blob([html], { type: 'text/html' });
      const blobPlain = new Blob([html.replace(/<[^>]*>?/gm, '')], { type: 'text/plain' });
      const data = [new ClipboardItem({ 'text/html': blobHtml, 'text/plain': blobPlain })];
      await navigator.clipboard.write(data);
      showToast('Template copiado! Dê Ctrl+V no corpo do Gmail.');
    } catch {
      showToast('Não foi possível copiar para o Gmail neste navegador.', 'warn');
    }
  };

  const copyRawHtml = async () => {
    try {
      const html = generateEmailHtml(state);
      await navigator.clipboard.writeText(html);
      showToast('Código HTML copiado para a área de transferência!');
    } catch {
      showToast('Erro ao copiar o código HTML.', 'warn');
    }
  };

  const handleDownload = () => {
    try {
      const html = generateEmailHtml(state);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `template-${state.subject.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.html`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 100);
      showToast('Arquivo HTML baixado!');
    } catch {
      showToast('Erro ao processar o download.', 'warn');
    }
  };

  const handleNewTemplate = () => {
    skipNextAutoSaveRef.current = true;
    setAutoSaveStatus('idle');
    setState(prev => ({
      ...prev,
      activeTemplateId: null,
      activeTemplateName: 'Novo Rascunho',
      activeTemplateStatus: 'draft',
      blocks: INITIAL_BLOCKS,
      subject: 'Nova Campanha'
    }));
    showToast('Novo rascunho em branco iniciado! Seu trabalho anterior segue salvo em Pastas.');
  };

  const openSaveModal = (asCopy = false, preferredStatus?: TemplateStatus) => {
    const targetStatus = preferredStatus || state.activeTemplateStatus || 'draft';
    const hasCustomName =
      Boolean(state.activeTemplateName?.trim()) &&
      state.activeTemplateName !== 'Sem título' &&
      state.activeTemplateName !== 'Novo Rascunho';

    if (state.activeTemplateId && !asCopy && (hasCustomName || preferredStatus)) {
      // Atualiza o modelo/rascunho aberto diretamente com o status escolhido
      const now = Date.now();
      let savedItem: SavedTemplate | null = null;
      skipNextAutoSaveRef.current = true;
      setState(prev => {
        const nextTemplates = prev.savedTemplates.map(t => {
          if (t.id !== prev.activeTemplateId) return t;
          savedItem = {
            ...t,
            name: prev.activeTemplateName || t.name,
            clientId: prev.activeBrandId,
            status: targetStatus,
            subject: prev.subject,
            blocks: [...prev.blocks],
            templateBgColor: prev.templateBgColor,
            updatedAt: now
          };
          return savedItem;
        });
        return {
          ...prev,
          activeTemplateStatus: targetStatus,
          savedTemplates: nextTemplates
        };
      });
      setAutoSaveStatus('saved');

      const okMsg =
        targetStatus === 'ready'
          ? 'Modelo finalizado e salvo na pasta!'
          : 'Rascunho salvo na pasta!';

      if (cloudReady && savedItem) {
        upsertTemplateToCloud(savedItem, cloudTemplateIdsRef.current)
          .then(() => showToast(`${okMsg} (Sincronizado no Firebase)`))
          .catch(err => {
            if (String(err?.message).includes('PAYLOAD_TOO_LARGE')) {
              showToast('Salvo localmente! (Imagens muito pesadas para a nuvem — use URL para GIFs grandes)', 'warn');
            } else {
              showToast('Salvo localmente no aparelho.', 'warn');
            }
          });
      } else {
        showToast(okMsg);
      }
      return;
    }

    setSaveAsCopyMode(asCopy);
    setSaveNameInput(
      hasCustomName ? state.activeTemplateName : (state.subject || 'Campanha')
    );
    setSaveStatusInput(targetStatus);
    setSaveClientInput(state.activeBrandId);
    setIsSaveModalOpen(true);
  };

  const confirmSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = saveNameInput.trim();
    if (!cleanName) return;

    const now = Date.now();
    const shouldUpdateExisting = !saveAsCopyMode && Boolean(state.activeTemplateId);
    const templateId = shouldUpdateExisting && state.activeTemplateId
      ? state.activeTemplateId
      : 'tpl_' + Math.random().toString(36).slice(2, 11);

    const existingItem = shouldUpdateExisting
      ? state.savedTemplates.find(t => t.id === templateId)
      : undefined;

    const savedTemplate: SavedTemplate = {
      id: templateId,
      name: cleanName,
      clientId: saveClientInput,
      status: saveStatusInput,
      createdAt: existingItem?.createdAt || now,
      updatedAt: now,
      subject: state.subject,
      blocks: [...state.blocks],
      templateBgColor: state.templateBgColor
    };

    const targetBrand = state.brands.find(b => b.id === saveClientInput) || state.brands[0];

    skipNextAutoSaveRef.current = true;
    setState(prev => ({
      ...prev,
      activeBrandId: saveClientInput,
      activeTemplateId: templateId,
      activeTemplateName: cleanName,
      activeTemplateStatus: saveStatusInput,
      social: targetBrand?.social || prev.social,
      savedTemplates: existingItem
        ? prev.savedTemplates.map(t => (t.id === templateId ? savedTemplate : t))
        : [savedTemplate, ...prev.savedTemplates]
    }));

    setAutoSaveStatus('saved');
    setIsSaveModalOpen(false);
    setSaveAsCopyMode(false);

    if (cloudReady) {
      try {
        if (targetBrand) {
          await upsertBrandToCloud({ ...targetBrand, social: state.social }, cloudBrandIdsRef.current);
        }
        await upsertTemplateToCloud(savedTemplate, cloudTemplateIdsRef.current);
        showToast(`${saveStatusInput === 'draft' ? 'Rascunho' : 'Modelo finalizado'} salvo em "${targetBrand?.name}"!`);
      } catch (err: any) {
        if (String(err?.message).includes('PAYLOAD_TOO_LARGE')) {
          showToast('Salvo no aparelho! (Arquivo excede 900KB do Firestore — prefira URL para GIFs grandes)', 'warn');
        } else {
          showToast('Salvo localmente no aparelho.', 'warn');
        }
      }
    } else {
      showToast(`${saveStatusInput === 'draft' ? 'Rascunho' : 'Modelo finalizado'} salvo localmente!`);
    }
  };

  const handleLoadTemplate = (template: SavedTemplate) => {
    const clientBrand = state.brands.find(b => b.id === template.clientId);
    skipNextAutoSaveRef.current = true;
    setAutoSaveStatus('saved');
    setState(prev => ({
      ...prev,
      activeBrandId: clientBrand ? clientBrand.id : prev.activeBrandId,
      activeTemplateId: template.id,
      activeTemplateName: template.name,
      activeTemplateStatus: template.status || 'draft',
      social: clientBrand?.social || prev.social,
      blocks: template.blocks,
      subject: template.subject,
      templateBgColor: template.templateBgColor
    }));
    setIsGalleryOpen(false);
    showToast(`Editando "${template.name}"`);
  };

  const handleToggleTemplateStatusInGallery = async (template: SavedTemplate, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextStatus: TemplateStatus = template.status === 'ready' ? 'draft' : 'ready';
    const updated: SavedTemplate = { ...template, status: nextStatus, updatedAt: Date.now() };
    skipNextAutoSaveRef.current = true;
    setState(prev => ({
      ...prev,
      activeTemplateStatus: prev.activeTemplateId === template.id ? nextStatus : prev.activeTemplateStatus,
      savedTemplates: prev.savedTemplates.map(t => (t.id === template.id ? updated : t))
    }));
    if (cloudReady) {
      upsertTemplateToCloud(updated, cloudTemplateIdsRef.current).catch(() => {});
    }
  };

  const handleSaveTemplateMeta = async (e: React.FormEvent, template: SavedTemplate) => {
    e.preventDefault();
    e.stopPropagation();
    const cleanName = editingTemplateName.trim() || template.name;
    const nextClientId = editingTemplateClientId || template.clientId;
    const updated: SavedTemplate = {
      ...template,
      name: cleanName,
      clientId: nextClientId,
      updatedAt: Date.now()
    };

    const movedBrand = state.brands.find(b => b.id === nextClientId);

    skipNextAutoSaveRef.current = true;
    setState(prev => ({
      ...prev,
      activeTemplateName: prev.activeTemplateId === template.id ? cleanName : prev.activeTemplateName,
      activeBrandId: prev.activeTemplateId === template.id && movedBrand ? movedBrand.id : prev.activeBrandId,
      social: prev.activeTemplateId === template.id && movedBrand?.social ? movedBrand.social : prev.social,
      savedTemplates: prev.savedTemplates.map(t => (t.id === template.id ? updated : t))
    }));

    setEditingTemplateId(null);
    if (cloudReady) {
      upsertTemplateToCloud(updated, cloudTemplateIdsRef.current).catch(() => {});
    }
    showToast(`Arquivo atualizado para "${cleanName}"!`);
  };

  const handleDeleteSavedTemplate = async (id: string) => {
    setState(prev => ({
      ...prev,
      activeTemplateId: prev.activeTemplateId === id ? null : prev.activeTemplateId,
      savedTemplates: prev.savedTemplates.filter(t => t.id !== id)
    }));
    setConfirmDeleteTemplateId(null);
    if (cloudReady) {
      deleteTemplateFromCloud(id).catch(() => {});
    }
    showToast('Modelo excluído.');
  };

  const handleCreateBrand = async (newBrand: BrandSettings, previousBrand?: BrandSettings) => {
    showToast(`Pasta "${newBrand.name}" criada! Seus clientes anteriores continuam salvos.`);
    if (cloudReady) {
      if (previousBrand) {
        upsertBrandToCloud(
          { ...previousBrand, name: previousBrand.name.trim() || 'Cliente sem nome' },
          cloudBrandIdsRef.current
        ).catch(() => {});
      }
      upsertBrandToCloud(newBrand, cloudBrandIdsRef.current).catch(() => {});
    }
  };

  const handleSaveBrand = async () => {
    const activeBrand = state.brands.find(b => b.id === state.activeBrandId) || state.brands[0];
    if (!activeBrand) return;
    const cleanName = activeBrand.name.trim() || 'Cliente sem nome';
    const updatedBrand: BrandSettings = {
      ...activeBrand,
      name: cleanName,
      social: state.social
    };

    const nextBrands = state.brands.map(b => (b.id === updatedBrand.id ? updatedBrand : b));
    setState(prev => ({
      ...prev,
      brands: nextBrands
    }));
    await saveAppState({ ...state, brands: nextBrands });

    if (cloudReady) {
      try {
        await upsertBrandToCloud(updatedBrand, cloudBrandIdsRef.current);
        setCloudSetupHint(null);
        showToast(`Dados de "${cleanName}" salvos no dispositivo e no Firebase!`);
      } catch (err: any) {
        if (String(err?.message).includes('PAYLOAD_TOO_LARGE')) {
          showToast(`"${cleanName}" salvo no aparelho! (Banner/logo excede 900KB do Firestore — prefira URL)`, 'warn');
        } else if (String(err?.message).includes('Missing or insufficient permissions')) {
          setCloudSetupHint('As regras do Firestore bloquearam a gravação. Cole e publique as regras atualizadas em Firestore Database → Rules no Firebase Console.');
          showToast(`"${cleanName}" salvo no aparelho (sem permissão no Firebase).`, 'warn');
        } else {
          showToast(`"${cleanName}" salvo localmente no aparelho.`, 'warn');
        }
      }
    } else {
      showToast(`Dados de "${cleanName}" salvos!`);
    }
  };

  const handleDeleteBrand = async (brandId: string) => {
    const emptySocial = { instagram: '', facebook: '', tiktok: '', whatsapp: '', youtube: '', linkedin: '', spotify: '', website: '' };
    if (state.brands.length <= 1) {
      const freshBrand: BrandSettings = {
        ...DEFAULT_BRAND,
        id: 'cli_' + Math.random().toString(36).slice(2, 10),
        name: 'Minha Marca',
        logoUrl: '',
        logoWidth: 160,
        bannerUrl: '',
        bannerGifUrl: '',
        bannerRounded: true,
        social: emptySocial
      };
      setState(prev => ({
        ...prev,
        brands: [freshBrand],
        activeBrandId: freshBrand.id,
        social: emptySocial
      }));
      cloudBrandIdsRef.current.delete(brandId);
      if (cloudReady) {
        deleteBrandFromCloud(brandId).catch(() => {});
      }
      showToast('Pasta limpa e reiniciada.');
      return;
    }

    const remaining = state.brands.filter(b => b.id !== brandId);
    const fallback = remaining[0];
    setState(prev => ({
      ...prev,
      brands: remaining,
      activeBrandId: prev.activeBrandId === brandId ? fallback.id : prev.activeBrandId,
      social: prev.activeBrandId === brandId ? (fallback.social || emptySocial) : prev.social
    }));
    cloudBrandIdsRef.current.delete(brandId);
    if (cloudReady) {
      deleteBrandFromCloud(brandId).catch(() => {});
    }
    showToast('Pasta de cliente removida.');
  };

  const handleTestCloudSync = async () => {
    await syncFromCloud();
    const activeBrand = state.brands.find(b => b.id === state.activeBrandId) || state.brands[0];
    if (!activeBrand) return;
    try {
      await upsertBrandToCloud(
        { ...activeBrand, name: activeBrand.name.trim() || 'Cliente sem nome', social: state.social },
        cloudBrandIdsRef.current
      );
      setCloudSetupHint(null);
      setCloudReady(true);
      showToast('Firebase conectado e salvando normalmente!');
    } catch (err: any) {
      if (String(err?.message || '').includes('Missing or insufficient permissions')) {
        setCloudSetupHint('As regras do Firestore ainda estão bloqueando a gravação. Verifique se você clicou em "Publicar" em Firestore Database → Regras.');
        showToast('Ainda sem permissão de gravação no Firestore.', 'warn');
      }
    }
  };

  const handleQuickSwitchClient = (brandId: string) => {
    const brand = state.brands.find(b => b.id === brandId);
    if (!brand) return;
    setState(prev => ({
      ...prev,
      brands: prev.brands.map(b => b.id === prev.activeBrandId ? { ...b, social: prev.social } : b),
      activeBrandId: brand.id,
      social: {
        instagram: brand.social?.instagram || '',
        facebook: brand.social?.facebook || '',
        tiktok: brand.social?.tiktok || '',
        whatsapp: brand.social?.whatsapp || '',
        youtube: brand.social?.youtube || '',
        linkedin: brand.social?.linkedin || '',
        spotify: brand.social?.spotify || '',
        website: brand.social?.website || ''
      }
    }));
  };

  const filteredTemplates = state.savedTemplates.filter(t => {
    if (galleryStatusFilter !== 'all' && (t.status || 'draft') !== galleryStatusFilter) return false;
    if (galleryClientFilter !== 'all' && (t.clientId || 'default') !== galleryClientFilter) return false;
    if (gallerySearch.trim()) {
      const q = gallerySearch.toLowerCase();
      if (!t.name.toLowerCase().includes(q) && !t.subject.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const draftCount = state.savedTemplates.filter(t => (t.status || 'draft') === 'draft').length;
  const readyCount = state.savedTemplates.filter(t => t.status === 'ready').length;

  const BLOCK_LABELS: Record<string, string> = {
    text: 'Texto',
    image: 'Imagem / GIF',
    button: 'Botão CTA',
    list: 'Lista',
    quote: 'Citação',
    imageText: 'Imagem + Texto',
    card: 'Card Colorido',
    cardsGrid: 'Grade de Cards'
  };

  const selectedBlockIndex = selectedBlockId ? state.blocks.findIndex(b => b.id === selectedBlockId) : -1;
  const selectedBlock = selectedBlockIndex !== -1 ? state.blocks[selectedBlockIndex] : null;

  const handleSelectedBlockMove = (direction: 'up' | 'down') => {
    if (!selectedBlockId) return;
    setState(prev => {
      const idx = prev.blocks.findIndex(b => b.id === selectedBlockId);
      if (idx === -1) return prev;
      if (direction === 'up' && idx === 0) return prev;
      if (direction === 'down' && idx === prev.blocks.length - 1) return prev;
      const next = [...prev.blocks];
      const target = direction === 'up' ? idx - 1 : idx + 1;
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, blocks: next };
    });
    setTimeout(() => scrollToBlock(selectedBlockId), 60);
  };

  const handleSelectedBlockDuplicate = () => {
    if (!selectedBlock) return;
    const copy = {
      ...JSON.parse(JSON.stringify(selectedBlock)),
      id: 'blk_' + Math.random().toString(36).slice(2, 10)
    };
    setState(prev => {
      const idx = prev.blocks.findIndex(b => b.id === selectedBlock.id);
      if (idx === -1) return prev;
      const next = [...prev.blocks];
      next.splice(idx + 1, 0, copy);
      return { ...prev, blocks: next };
    });
    setSelectedBlockId(copy.id);
    setTimeout(() => scrollToBlock(copy.id), 60);
    showToast('Bloco duplicado!');
  };

  const handleSelectedBlockDelete = () => {
    if (!selectedBlockId) return;
    const deletedId = selectedBlockId;
    setState(prev => ({
      ...prev,
      blocks: prev.blocks.filter(b => b.id !== deletedId)
    }));
    setSelectedBlockId(null);
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage({ type: 'SCROLL_TO_BLOCK', id: null }, '*');
    }
    showToast('Bloco removido!');
  };

  if (isLoadingDB) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-brand-bg">
        <div className="relative">
          <img
            src="https://raw.githubusercontent.com/easybyzcreator/imagens/51484184e88200f6a6c17ba6fe2b1e5df24f25ba/logo%20easy%20byz%20-%20fundo%20transparente.png"
            alt="Carregando"
            className="w-20 h-20 object-contain opacity-80"
          />
          <div className="mt-6 w-8 h-8 mx-auto border-2 border-brand-green/20 border-t-brand-green rounded-full animate-spin" />
        </div>
        <p className="mt-4 text-xs font-semibold tracking-wider text-gray-400">Carregando estúdio...</p>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-brand-bg relative overflow-hidden p-6">
        <div className="w-full max-w-sm z-10 flex flex-col items-center space-y-8">
          <div className="text-center space-y-3">
            <img
              src="https://raw.githubusercontent.com/easybyzcreator/imagens/51484184e88200f6a6c17ba6fe2b1e5df24f25ba/logo%20easy%20byz%20-%20fundo%20transparente.png"
              alt="Logo EASY MAILMKT"
              className="w-24 h-24 object-contain mx-auto"
            />
            <div>
              <h1 className="text-4xl font-extrabold tracking-tight uppercase leading-none">
                EASY <span className="bg-gradient-to-r from-brand-green to-brand-blue bg-clip-text text-transparent italic">MAILMKT</span>
              </h1>
              <p className="text-gray-400 text-xs font-medium mt-2">Studio de Campanhas & Templates</p>
            </div>
          </div>

          <form
            onSubmit={handleLogin}
            className="w-full bg-[#0D2330] border border-white/10 p-7 rounded-2xl shadow-xl space-y-5"
          >
            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-300 block text-center">
                Senha de Acesso
              </label>
              <input
                type="password"
                inputMode="numeric"
                required
                placeholder="Digite a senha..."
                value={loginPin}
                onChange={e => {
                  setLoginPin(e.target.value);
                  setLoginError('');
                }}
                className="w-full bg-brand-bg border border-white/15 px-4 py-3.5 rounded-xl text-base outline-none focus:border-brand-green transition-colors text-white text-center tracking-[0.35em] font-mono placeholder:tracking-normal placeholder:text-gray-600"
              />
              {loginError && (
                <p className="text-xs text-red-400 text-center font-medium">{loginError}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full bg-brand-green text-black font-bold py-3.5 rounded-xl hover:bg-white transition-colors text-sm disabled:opacity-60"
            >
              {isLoggingIn ? 'Entrando...' : 'Entrar no Portal'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-brand-bg text-white font-sans overflow-x-hidden relative">
      {/* Toast não-bloqueante */}
      {toastMessage && (
        <div className={`fixed bottom-5 right-5 z-[120] px-4 py-3 rounded-xl border text-xs font-semibold shadow-2xl transition-all ${
          toastMessage.type === 'warn'
            ? 'bg-amber-950/95 border-amber-400/40 text-amber-100'
            : 'bg-[#0D2330]/95 border-brand-green/50 text-white'
        }`}>
          {toastMessage.text}
        </div>
      )}

      {/* Header limpo com filtros de Pasta + Rascunhos + Ações */}
      <header className="relative lg:sticky lg:top-0 z-50 bg-brand-bg/95 backdrop-blur-md border-b border-white/10 py-2.5 px-3 md:px-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="https://raw.githubusercontent.com/easybyzcreator/imagens/51484184e88200f6a6c17ba6fe2b1e5df24f25ba/logo%20easy%20byz%20-%20fundo%20transparente.png" alt="Logo" className="w-8 h-8 sm:w-10 sm:h-10 object-contain flex-shrink-0" />
            <span className="text-base sm:text-lg font-extrabold tracking-tight uppercase whitespace-nowrap">
              EASY <span className="bg-gradient-to-r from-brand-green to-brand-blue bg-clip-text text-transparent italic pr-1">MAILMKT</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 lg:ml-3 lg:pl-3 lg:border-l border-white/10 min-w-0">
            <span className="text-[11px] text-gray-400 hidden sm:inline">Pasta:</span>
            <select
              value={state.activeBrandId}
              onChange={e => handleQuickSwitchClient(e.target.value)}
              className="bg-[#0D2330] border border-white/15 rounded-lg px-2 py-1.5 text-xs font-semibold text-white outline-none focus:border-brand-blue max-w-[140px] sm:max-w-[170px] truncate"
            >
              {state.brands.map(b => (
                <option key={b.id} value={b.id}>{b.name.trim() || 'Cliente sem nome'}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 lg:pb-0 lg:flex-wrap custom-scrollbar">
          <button
            onClick={handleNewTemplate}
            className="px-3 py-2 rounded-xl text-xs font-bold text-brand-green hover:bg-brand-green/10 transition-colors border border-brand-green/25 whitespace-nowrap"
          >
            + Novo
          </button>

          <button
            onClick={() => {
              setGalleryStatusFilter('draft');
              setGalleryClientFilter('all');
              setIsGalleryOpen(true);
            }}
            className="px-3 py-2 rounded-xl text-xs font-bold text-amber-300 hover:bg-amber-400/10 transition-colors border border-amber-400/25 whitespace-nowrap tabular-nums"
          >
            Rascunhos ({draftCount})
          </button>

          <button
            onClick={() => {
              setGalleryStatusFilter('all');
              setGalleryClientFilter('all');
              setIsGalleryOpen(true);
            }}
            className="px-3 py-2 rounded-xl text-xs font-bold text-brand-blue hover:bg-brand-blue/10 transition-colors border border-brand-blue/25 whitespace-nowrap tabular-nums"
          >
            Pastas ({state.savedTemplates.length})
          </button>

          <button
            onClick={() => openSaveModal(false, 'draft')}
            className="px-3 py-2 rounded-xl text-xs font-bold text-amber-200 bg-amber-400/10 hover:bg-amber-400/20 transition-colors border border-amber-400/25 whitespace-nowrap"
            title="Salvar alterações como Rascunho"
          >
            Salvar Rascunho
          </button>

          <button
            onClick={() => openSaveModal(false, 'ready')}
            className="px-3 py-2 rounded-xl text-xs font-bold text-black bg-brand-green hover:bg-white transition-colors whitespace-nowrap"
            title="Marcar como Finalizado e salvar na pasta"
          >
            Finalizar
          </button>

          {state.activeTemplateId && (
            <button
              onClick={() => openSaveModal(true)}
              className="px-2.5 py-2 rounded-xl text-xs font-semibold text-gray-300 hover:bg-white/10 transition-colors whitespace-nowrap"
              title="Salvar como uma nova cópia"
            >
              Salvar Como
            </button>
          )}

          <div className="w-px h-5 bg-white/10 mx-1 hidden sm:block" />

          <button
            onClick={copyForGmail}
            className="px-3 py-2 rounded-xl text-xs font-bold text-white hover:bg-white/10 transition-colors whitespace-nowrap"
          >
            Copiar Gmail
          </button>
          <button
            onClick={copyRawHtml}
            className="px-3 py-2 rounded-xl text-xs font-bold text-brand-blue hover:bg-brand-blue/10 transition-colors border border-brand-blue/25 whitespace-nowrap"
          >
            HTML
          </button>
          <button
            onClick={handleDownload}
            className="bg-brand-blue text-black px-4 py-2 rounded-xl text-xs font-extrabold hover:bg-white transition-colors whitespace-nowrap"
          >
            Baixar
          </button>

          <button
            onClick={() => setIsHelpOpen(true)}
            className="px-2.5 py-2 rounded-xl text-xs font-bold text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
            title="Instruções de Uso"
          >
            ?
          </button>

          <button
            onClick={handleLogout}
            className="p-2 rounded-xl text-red-400 hover:bg-red-500/10 transition-colors"
            title="Sair"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>
          </button>
        </div>
      </header>

      {/* Aviso de configuração do Firebase Console caso regras ou auth anônima ainda não estejam ativas */}
      {cloudSetupHint && (
        <div className="bg-amber-500/10 border-b border-amber-400/25 px-4 py-2.5 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-3">
          <span>{cloudSetupHint}</span>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={handleTestCloudSync}
              className="px-3 py-1 rounded-lg bg-amber-400 text-black font-bold hover:bg-white transition-colors"
            >
              Testar agora
            </button>
            <button type="button" onClick={() => setCloudSetupHint(null)} className="text-amber-300 font-bold px-2 hover:text-white">Fechar</button>
          </div>
        </div>
      )}

      {/* Modal Salvar / Novo Rascunho em Pasta de Cliente */}
      {isSaveModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsSaveModalOpen(false)} />
          <form
            onSubmit={confirmSaveModal}
            className="bg-[#0D2330] border border-white/15 w-full max-w-md rounded-2xl p-6 relative z-10 space-y-5 shadow-2xl"
          >
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-extrabold text-white">Salvar na Pasta</h2>
              <button type="button" onClick={() => setIsSaveModalOpen(false)} className="text-gray-400 hover:text-white text-xl leading-none">×</button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-400 block mb-1">Nome do Modelo / Campanha</label>
                <input
                  type="text"
                  required
                  value={saveNameInput}
                  onChange={e => setSaveNameInput(e.target.value)}
                  className="w-full bg-brand-bg border border-white/15 px-3 py-2.5 rounded-xl text-sm text-white outline-none focus:border-brand-green"
                  placeholder="Ex: Promoção de Verão"
                />
              </div>

              <div>
                <label className="text-xs text-gray-400 block mb-1">Pasta do Cliente</label>
                <select
                  value={saveClientInput}
                  onChange={e => setSaveClientInput(e.target.value)}
                  className="w-full bg-brand-bg border border-white/15 px-3 py-2.5 rounded-xl text-sm text-white outline-none focus:border-brand-blue"
                >
                  {state.brands.map(b => (
                    <option key={b.id} value={b.id}>{b.name.trim() || 'Cliente sem nome'}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-gray-400 block mb-1">Situação</label>
                <div className="grid grid-cols-2 gap-2 bg-brand-bg p-1 rounded-xl border border-white/10">
                  <button
                    type="button"
                    onClick={() => setSaveStatusInput('draft')}
                    className={`py-2 rounded-lg text-xs font-bold transition-colors ${saveStatusInput === 'draft' ? 'bg-amber-400 text-black' : 'text-gray-400 hover:text-white'}`}
                  >
                    Rascunho
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaveStatusInput('ready')}
                    className={`py-2 rounded-lg text-xs font-bold transition-colors ${saveStatusInput === 'ready' ? 'bg-brand-green text-black' : 'text-gray-400 hover:text-white'}`}
                  >
                    Finalizado
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setIsSaveModalOpen(false)} className="px-4 py-2 rounded-xl text-xs font-bold text-gray-400 hover:text-white">Cancelar</button>
              <button type="submit" className="px-5 py-2.5 rounded-xl text-xs font-extrabold bg-brand-green text-black hover:bg-white transition-colors">
                Salvar Agora
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Biblioteca organizada por Pastas de Clientes e Rascunhos */}
      {isGalleryOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsGalleryOpen(false)} />
          <div className="bg-[#0A1E29] border border-white/15 w-full max-w-3xl max-h-[85vh] rounded-3xl shadow-2xl relative z-10 flex flex-col overflow-hidden">
            <div className="p-6 border-b border-white/10 flex justify-between items-center gap-4">
              <div>
                <h2 className="text-xl font-extrabold text-white">Pastas de Clientes & Rascunhos</h2>
                <p className="text-xs text-gray-400 mt-0.5 tabular-nums">
                  {readyCount} finalizados · {draftCount} rascunhos {cloudReady ? '· Sincronizado com Firebase' : '· Salvo neste dispositivo'}
                </p>
              </div>
              <button onClick={() => setIsGalleryOpen(false)} className="p-2 hover:bg-white/10 rounded-full text-gray-400 hover:text-white">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
              </button>
            </div>

            {/* Filtros da Biblioteca */}
            <div className="px-6 py-4 bg-black/20 border-b border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 bg-brand-bg p-1 rounded-xl border border-white/10">
                  <button
                    onClick={() => setGalleryStatusFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${galleryStatusFilter === 'all' ? 'bg-white text-black' : 'text-gray-400 hover:text-white'}`}
                  >
                    Todos
                  </button>
                  <button
                    onClick={() => setGalleryStatusFilter('draft')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${galleryStatusFilter === 'draft' ? 'bg-amber-400 text-black' : 'text-gray-400 hover:text-white'}`}
                  >
                    Rascunhos
                  </button>
                  <button
                    onClick={() => setGalleryStatusFilter('ready')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${galleryStatusFilter === 'ready' ? 'bg-brand-green text-black' : 'text-gray-400 hover:text-white'}`}
                  >
                    Finalizados
                  </button>
                </div>

                <input
                  type="search"
                  value={gallerySearch}
                  onChange={e => setGallerySearch(e.target.value)}
                  placeholder="Buscar modelo ou assunto..."
                  className="flex-1 min-w-[200px] bg-brand-bg border border-white/10 px-3 py-2 rounded-xl text-xs text-white outline-none focus:border-brand-blue"
                />
              </div>

              {/* Pastas por Cliente */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
                <button
                  onClick={() => setGalleryClientFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${
                    galleryClientFilter === 'all'
                      ? 'bg-brand-blue text-black border-brand-blue'
                      : 'bg-white/5 text-gray-300 border-white/10 hover:border-white/25'
                  }`}
                >
                  Todas as Pastas
                </button>
                {state.brands.map(brand => {
                  const count = state.savedTemplates.filter(t => (t.clientId || 'default') === brand.id).length;
                  return (
                    <button
                      key={brand.id}
                      onClick={() => setGalleryClientFilter(brand.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors tabular-nums ${
                        galleryClientFilter === brand.id
                          ? 'bg-brand-blue text-black border-brand-blue'
                          : 'bg-white/5 text-gray-300 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {brand.name.trim() || 'Cliente sem nome'} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-3 custom-scrollbar">
              {filteredTemplates.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <p className="text-gray-400 text-sm font-medium">Nenhum modelo encontrado nesta pasta/filtro.</p>
                  <button
                    onClick={() => {
                      setIsGalleryOpen(false);
                      openSaveModal(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-brand-green text-black text-xs font-bold"
                  >
                    Salvar Campanha Atual aqui
                  </button>
                </div>
              ) : (
                filteredTemplates.map(template => {
                  const clientName = state.brands.find(b => b.id === template.clientId)?.name || 'Minha Marca';
                  const isDraft = (template.status || 'draft') === 'draft';
                  const isEditingThis = editingTemplateId === template.id;
                  const isConfirmingDelete = confirmDeleteTemplateId === template.id;

                  return (
                    <div
                      key={template.id}
                      onClick={() => {
                        if (!isEditingThis && !isConfirmingDelete) {
                          handleLoadTemplate(template);
                        }
                      }}
                      className="group bg-white/[0.04] border border-white/10 p-4 rounded-2xl hover:border-brand-blue/40 hover:bg-white/[0.07] transition-all cursor-pointer space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-sm text-white group-hover:text-brand-blue transition-colors truncate">
                              {template.name}
                            </h4>
                            <span className={`text-[11px] font-bold flex-shrink-0 ${isDraft ? 'text-amber-300' : 'text-brand-green'}`}>
                              {isDraft ? 'Rascunho' : 'Finalizado'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-gray-400 tabular-nums">
                            <span>{clientName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{new Date(template.updatedAt || template.createdAt).toLocaleDateString('pt-BR')}</span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-[210px] sm:max-w-[240px]">{template.subject}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-1.5 flex-shrink-0" onClick={e => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditingThis) {
                                setEditingTemplateId(null);
                              } else {
                                setConfirmDeleteTemplateId(null);
                                setEditingTemplateId(template.id);
                                setEditingTemplateName(template.name);
                                setEditingTemplateClientId(template.clientId || state.activeBrandId);
                              }
                            }}
                            className={`p-2 rounded-xl transition-colors ${isEditingThis ? 'bg-brand-blue text-black' : 'text-gray-400 hover:text-white hover:bg-white/10'}`}
                            title="Editar nome ou trocar pasta do cliente"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                          </button>

                          <button
                            type="button"
                            onClick={e => handleToggleTemplateStatusInGallery(template, e)}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white/5 hover:bg-white/15 text-gray-300 border border-white/10"
                            title="Alternar entre Rascunho e Finalizado"
                          >
                            {isDraft ? 'Marcar Pronto' : 'Mover p/ Rascunho'}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingTemplateId(null);
                              setConfirmDeleteTemplateId(isConfirmingDelete ? null : template.id);
                            }}
                            className="p-2 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-colors"
                            title="Excluir"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                          </button>
                        </div>
                      </div>

                      {isEditingThis && (
                        <form
                          onSubmit={e => handleSaveTemplateMeta(e, template)}
                          onClick={e => e.stopPropagation()}
                          className="p-3 rounded-xl bg-brand-bg border border-brand-blue/35 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end"
                        >
                          <div className="sm:col-span-5">
                            <label className="text-[10px] text-gray-400 block mb-1">Nome do Arquivo</label>
                            <input
                              type="text"
                              autoFocus
                              required
                              value={editingTemplateName}
                              onChange={e => setEditingTemplateName(e.target.value)}
                              className="w-full bg-[#0D2330] border border-white/15 px-2.5 py-1.5 rounded-lg text-xs text-white outline-none focus:border-brand-blue"
                              placeholder="Nome da campanha"
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <label className="text-[10px] text-gray-400 block mb-1">Pasta do Cliente</label>
                            <select
                              value={editingTemplateClientId}
                              onChange={e => setEditingTemplateClientId(e.target.value)}
                              className="w-full bg-[#0D2330] border border-white/15 px-2.5 py-1.5 rounded-lg text-xs text-white outline-none focus:border-brand-blue"
                            >
                              {state.brands.map(b => (
                                <option key={b.id} value={b.id}>{b.name.trim() || 'Cliente sem nome'}</option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-3 flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingTemplateId(null)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] text-gray-400 hover:text-white hover:bg-white/10"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-brand-green text-black hover:bg-white transition-colors"
                            >
                              Salvar
                            </button>
                          </div>
                        </form>
                      )}

                      {isConfirmingDelete && (
                        <div
                          onClick={e => e.stopPropagation()}
                          className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="text-red-200">Excluir "{template.name}" permanentemente?</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTemplateId(null)}
                              className="px-2.5 py-1 rounded-lg bg-white/10 text-gray-200 hover:bg-white/20"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSavedTemplate(template.id)}
                              className="px-2.5 py-1 rounded-lg bg-red-500 text-white font-bold hover:bg-red-600"
                            >
                              Excluir
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Instruções de Uso (? Ajuda) */}
      {isHelpOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsHelpOpen(false)} />
          <div className="bg-[#0D2330] border border-white/15 w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl p-6 md:p-8 relative z-10 space-y-6 shadow-2xl custom-scrollbar">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-extrabold text-white">Como usar o EASY MAILMKT</h2>
              <button onClick={() => setIsHelpOpen(false)} className="p-2 hover:bg-white/10 rounded-full text-gray-400 hover:text-white">×</button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-brand-bg p-5 rounded-2xl border border-white/10 space-y-2">
                <h3 className="font-bold text-sm text-brand-green">Envio pelo Gmail / Pessoal</h3>
                <p className="text-xs text-gray-300 leading-relaxed">
                  Clique em <strong>Copiar Gmail</strong> no topo, abra seu e-mail em "Escrever" e dê <strong>Ctrl + V</strong> no corpo da mensagem.
                </p>
              </div>
              <div className="bg-brand-bg p-5 rounded-2xl border border-white/10 space-y-2">
                <h3 className="font-bold text-sm text-brand-blue">Mailchimp, Brevo, RD Station</h3>
                <p className="text-xs text-gray-300 leading-relaxed">
                  Clique em <strong>Baixar</strong> (ou <strong>HTML</strong>) e importe o código na sua plataforma de disparo em massa.
                </p>
              </div>
            </div>

            <div className="bg-brand-bg p-5 rounded-2xl border border-white/10 space-y-2">
              <h3 className="font-bold text-sm text-white">GIFs Animados & Artes Recortadas</h3>
              <p className="text-xs text-gray-300 leading-relaxed">
                Para movimentos dentro do e-mail (que funcionam no Gmail e Outlook), use arquivos <strong>.GIF</strong> ou cole a URL de um GIF hospedado. Para artes com recorte transparente feitas fora, suba em <strong>.PNG</strong> e marque a opção <em>"Arte recortada (sem bordas)"</em> no bloco.
              </p>
            </div>

            <div className="bg-brand-bg p-5 rounded-2xl border border-white/10 space-y-2">
              <h3 className="font-bold text-sm text-white">Tags de Personalização</h3>
              <p className="text-xs text-gray-300 leading-relaxed">
                Use <span className="font-mono text-brand-green">*|FNAME|*</span> no Mailchimp ou <span className="font-mono text-brand-green">{'{{ contact.FIRSTNAME }}'}</span> no Brevo diretamente dentro dos blocos de texto.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Alternador Mobile rápido: Editor vs Preview */}
      <div className="lg:hidden sticky top-0 z-40 bg-brand-bg/95 backdrop-blur-md border-b border-white/10 px-3 py-2">
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0D2330] rounded-xl border border-white/10">
          <button
            type="button"
            onClick={() => setMobilePane('editor')}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors ${
              mobilePane === 'editor' ? 'bg-brand-green text-black' : 'text-gray-300 hover:text-white'
            }`}
          >
            Editar ({state.blocks.length} blocos)
          </button>
          <button
            type="button"
            onClick={() => {
              setMobilePane('preview');
              setPreviewDevice('mobile');
              setTimeout(() => pushPreviewUpdate(), 60);
            }}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors ${
              mobilePane === 'preview' ? 'bg-brand-blue text-black' : 'text-gray-300 hover:text-white'
            }`}
          >
            Visualizar Preview
          </button>
        </div>
      </div>

      {/* Workspace principal: Editor à esquerda + Preview à direita */}
      <main className="flex-grow grid grid-cols-1 lg:grid-cols-12 overflow-x-hidden">
        <div className={`${mobilePane === 'editor' ? 'block' : 'hidden'} lg:block lg:col-span-5 xl:col-span-4 p-3 sm:p-4 md:p-5 overflow-y-auto custom-scrollbar lg:border-r border-white/10 lg:h-[calc(100vh-68px)]`}>
          <Editor
            state={state}
            setState={setState}
            onBlockFocus={scrollToBlock}
            onDeleteBrand={handleDeleteBrand}
            onCreateBrand={handleCreateBrand}
            onSaveBrand={handleSaveBrand}
            activeTab={editorTab}
            onTabChange={setEditorTab}
            selectedBlockId={selectedBlockId}
            onSelectBlock={setSelectedBlockId}
          />
        </div>

        <div className={`${mobilePane === 'preview' ? 'flex' : 'hidden'} lg:flex lg:col-span-7 xl:col-span-8 bg-black/15 p-3 sm:p-4 md:p-6 flex-col items-center overflow-hidden min-h-[72vh] lg:min-h-0 lg:h-[calc(100vh-68px)]`}>
          <div className="w-full max-w-3xl flex flex-col flex-1 min-h-0 space-y-3">
            {/* Barra do Documento Ativo + Controles de Preview */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#0D2330] border border-white/10 px-3 py-2.5 rounded-2xl flex-shrink-0">
              <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                <input
                  type="text"
                  value={state.activeTemplateName}
                  onChange={e => setState(p => ({ ...p, activeTemplateName: e.target.value }))}
                  className="bg-black/20 border border-white/10 focus:border-brand-green rounded-lg px-2.5 py-1 text-xs sm:text-sm font-bold text-white outline-none w-full sm:w-auto sm:min-w-[140px] sm:max-w-[220px] truncate"
                  title="Clique para editar o nome do arquivo atual"
                />
                <div className="flex bg-brand-bg p-0.5 rounded-lg border border-white/10 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => openSaveModal(false, 'draft')}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors ${
                      state.activeTemplateStatus === 'draft'
                        ? 'bg-amber-400 text-black'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    Rascunho
                  </button>
                  <button
                    type="button"
                    onClick={() => openSaveModal(false, 'ready')}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors ${
                      state.activeTemplateStatus === 'ready'
                        ? 'bg-brand-green text-black'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    Finalizado
                  </button>
                </div>
                {autoSaveStatus !== 'idle' && (
                  <span className="text-[11px] text-gray-400 whitespace-nowrap">
                    {autoSaveStatus === 'saving' ? 'Salvando...' : 'Salvo auto'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 ml-auto">
                <div className="flex items-center gap-1 p-1 bg-brand-bg rounded-xl border border-white/10">
                  <button
                    onClick={() => setPreviewDevice('desktop')}
                    className={`p-1.5 rounded-lg transition-colors ${previewDevice === 'desktop' ? 'bg-brand-blue text-black' : 'text-gray-400 hover:text-white'}`}
                    title="Versão Computador"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>
                  </button>
                  <button
                    onClick={() => setPreviewDevice('mobile')}
                    className={`p-1.5 rounded-lg transition-colors ${previewDevice === 'mobile' ? 'bg-brand-blue text-black' : 'text-gray-400 hover:text-white'}`}
                    title="Versão Celular"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>
                  </button>
                </div>

                <button
                  onClick={() => setState(prev => ({ ...prev, previewMode: prev.previewMode === 'light' ? 'dark' : 'light' }))}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-colors border font-bold text-xs whitespace-nowrap ${
                    state.previewMode === 'dark' ? 'bg-white text-black border-white' : 'bg-transparent text-white border-white/20 hover:border-white/40'
                  }`}
                >
                  {state.previewMode === 'dark' ? 'Light' : 'Dark'}
                </button>
              </div>
            </div>

            {/* Iframe Preview */}
            <div className={`mx-auto flex-1 min-h-[58vh] lg:min-h-0 transition-all duration-300 rounded-2xl border border-white/10 overflow-hidden shadow-2xl bg-white relative ${previewDevice === 'mobile' ? 'max-w-[375px] w-full' : 'w-full'}`}>
              <iframe
                ref={iframeRef}
                title="Preview do E-mail"
                srcDoc={previewShellRef.current}
                onLoad={pushPreviewUpdate}
                className={`w-full h-full min-h-[58vh] lg:min-h-0 border-none transition-all duration-300 ${state.previewMode === 'dark' ? 'invert hue-rotate-180' : ''}`}
              />
            </div>

            {/* Barra Inferior de Ações do Bloco Selecionado */}
            <div className="flex-shrink-0 bg-[#0D2330] border border-white/10 px-3.5 py-2.5 rounded-2xl flex flex-wrap items-center justify-between gap-2">
              {selectedBlock ? (
                <>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-brand-green flex-shrink-0" />
                    <span className="text-xs font-bold text-white truncate">
                      Bloco {selectedBlockIndex + 1} de {state.blocks.length} · <span className="text-brand-green">{BLOCK_LABELS[selectedBlock.type] || selectedBlock.type}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setEditorTab('blocks');
                        setMobilePane('editor');
                        setTimeout(() => {
                          const el = document.getElementById(`editor-block-${selectedBlock.id}`);
                          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        }, 60);
                      }}
                      className="lg:hidden px-3 py-1.5 rounded-xl text-xs font-bold bg-brand-green text-black hover:bg-white transition-colors"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectedBlockMove('up')}
                      disabled={selectedBlockIndex <= 0}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white disabled:opacity-30 transition-colors"
                    >
                      ↑ Subir
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectedBlockMove('down')}
                      disabled={selectedBlockIndex >= state.blocks.length - 1}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white disabled:opacity-30 transition-colors"
                    >
                      ↓ Descer
                    </button>
                    <button
                      type="button"
                      onClick={handleSelectedBlockDuplicate}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white transition-colors"
                    >
                      Duplicar
                    </button>
                    <button
                      type="button"
                      onClick={handleSelectedBlockDelete}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-red-500/20 hover:bg-red-500/35 text-red-200 border border-red-500/35 transition-colors"
                    >
                      Excluir Bloco
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-xs text-gray-400">
                  Clique em qualquer bloco no preview acima para mover para cima/baixo, duplicar ou excluir.
                </p>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 5px; height: 5px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.14); border-radius: 10px; }
      `}</style>
    </div>
  );
};

export default App;
