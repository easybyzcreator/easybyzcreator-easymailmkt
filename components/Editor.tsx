import React, { useState, useRef } from 'react';
import { AppState, EmailBlock, BlockType, BrandSettings, GridCardItem } from '../types';
import { processMediaFile, cropImageToHeight } from '../services/dbService';

interface EditorProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onBlockFocus?: (id: string) => void;
  onDeleteBrand?: (brandId: string) => void;
  onCreateBrand?: (newBrand: BrandSettings, previousBrand?: BrandSettings) => void;
  onSaveBrand?: () => void;
  activeTab?: 'blocks' | 'brand';
  onTabChange?: (tab: 'blocks' | 'brand') => void;
  selectedBlockId?: string | null;
  onSelectBlock?: (id: string | null) => void;
}

const PRESET_FONTS = [
  { name: 'Plus Jakarta Sans', value: 'Plus Jakarta Sans' },
  { name: 'Arial', value: 'Arial' },
  { name: 'Montserrat', value: 'Montserrat' },
  { name: 'Playfair Display', value: 'Playfair Display' },
  { name: 'Poppins', value: 'Poppins' },
  { name: 'Roboto', value: 'Roboto' },
  { name: 'Open Sans', value: 'Open Sans' },
  { name: 'Lora', value: 'Lora' },
  { name: 'Merriweather', value: 'Merriweather' },
  { name: 'Georgia', value: 'Georgia' },
  { name: 'Verdana', value: 'Verdana' }
];

const Editor: React.FC<EditorProps> = ({
  state,
  setState,
  onBlockFocus,
  onDeleteBrand,
  onCreateBrand,
  onSaveBrand,
  activeTab,
  onTabChange,
  selectedBlockId,
  onSelectBlock
}) => {
  const [internalTab, setInternalTab] = useState<'blocks' | 'brand'>('blocks');
  const editorTab = activeTab ?? internalTab;
  const setEditorTab = (tab: 'blocks' | 'brand') => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };

  const [collapsedBlocks, setCollapsedBlocks] = useState<Set<string>>(new Set());
  const [mediaModeByBlock, setMediaModeByBlock] = useState<Record<string, 'upload' | 'url'>>({});
  const [headerMediaMode, setHeaderMediaMode] = useState<'upload' | 'url'>('upload');
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [croppingBlockId, setCroppingBlockId] = useState<string | null>(null);
  const [isAddingClient, setIsAddingClient] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [confirmDeleteBrandId, setConfirmDeleteBrandId] = useState<string | null>(null);
  const [confirmPreset, setConfirmPreset] = useState<'colorfulCards' | 'classic' | null>(null);
  const brandNameInputRef = useRef<HTMLInputElement>(null);

  const toggleCollapseBlock = (id: string) => {
    setCollapsedBlocks(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeBrand = state.brands.find(b => b.id === state.activeBrandId) || state.brands[0];

  const updateActiveBrand = (updates: Partial<BrandSettings>) => {
    setState(prev => ({
      ...prev,
      brands: prev.brands.map(b => b.id === prev.activeBrandId ? { ...b, ...updates } : b)
    }));
  };

  const updateBrandSocial = (field: 'instagram' | 'facebook' | 'tiktok' | 'whatsapp' | 'youtube' | 'linkedin' | 'spotify' | 'website', value: string) => {
    setState(prev => {
      const nextSocial = { ...prev.social, [field]: value };
      return {
        ...prev,
        social: nextSocial,
        brands: prev.brands.map(b => b.id === prev.activeBrandId ? { ...b, social: nextSocial } : b)
      };
    });
  };

  const handleSelectBrand = (brand: BrandSettings) => {
    setConfirmDeleteBrandId(null);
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

  const handleConfirmAddBrand = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newClientName.trim();
    if (!cleanName) return;

    const currentActive = state.brands.find(b => b.id === state.activeBrandId);
    const previousSnapshot = currentActive ? { ...currentActive, social: state.social } : undefined;
    const emptySocial = { instagram: '', facebook: '', tiktok: '', whatsapp: '', youtube: '', linkedin: '', spotify: '', website: '' };

    const newBrand: BrandSettings = {
      id: 'cli_' + Math.random().toString(36).slice(2, 10),
      name: cleanName,
      slogan: '',
      logoUrl: '',
      logoWidth: 160,
      headerType: 'logo',
      bannerUrl: '',
      bannerGifUrl: '',
      bannerRounded: true,
      primaryColor: '#00E6A8',
      secondaryColor: '#00CFFF',
      fontFamily: 'Plus Jakarta Sans',
      customFont: '',
      social: emptySocial
    };

    setState(prev => ({
      ...prev,
      brands: [
        ...prev.brands.map(b => b.id === prev.activeBrandId ? { ...b, social: prev.social } : b),
        newBrand
      ],
      activeBrandId: newBrand.id,
      social: emptySocial
    }));

    setNewClientName('');
    setIsAddingClient(false);
    setConfirmDeleteBrandId(null);
    onCreateBrand?.(newBrand, previousSnapshot);
  };

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>, callback: (dataUrl: string) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setMediaNotice(null);
      const { dataUrl, warning } = await processMediaFile(file);
      callback(dataUrl);
      if (warning) setMediaNotice(warning);
    } catch (err: any) {
      setMediaNotice(err?.message || 'Erro ao carregar arquivo.');
    } finally {
      e.target.value = '';
    }
  };

  const addBlock = (type: BlockType) => {
    const id = 'blk_' + Math.random().toString(36).slice(2, 10);
    const defaultGridItems: GridCardItem[] = [
      { id: 'g1', title: 'Sabor Verão', subtitle: 'Edição Limitada', bgColor: '#0D47A1', textColor: '#FFFFFF' },
      { id: 'g2', title: 'Wrap Tropical', subtitle: 'Mais Pedido', bgColor: '#FF2E1F', textColor: '#FFFFFF' },
      { id: 'g3', title: 'Café Gelado', subtitle: 'Novidade', bgColor: '#F77F00', textColor: '#FFFFFF' }
    ];

    const newBlock: EmailBlock = {
      id,
      type,
      title:
        type === 'text' ? 'Novo Título' :
        type === 'list' ? 'Lista de Destaques' :
        type === 'quote' ? 'Autor' :
        type === 'imageText' ? 'Destaque da Campanha' :
        type === 'card' ? 'TÍTULO DO CARD' :
        type === 'cardsGrid' ? 'Destaques do Cardápio' : '',
      content:
        type === 'quote' ? 'Sua frase aqui...' :
        type === 'card' ? 'Descreva a oferta ou novidade com texto curto e direto.' :
        type === 'cardsGrid' ? 'Novidades por tempo limitado' :
        'Escreva seu conteúdo aqui...',
      buttonText: type === 'button' ? 'Clique Aqui' : '',
      url: '',
      altText: '',
      caption: '',
      fontSize: '16',
      fontColor: type === 'card' ? '#14261C' : type === 'cardsGrid' ? '#FFFFFF' : '#333333',
      textAlign: type === 'button' || type === 'quote' || type === 'card' ? 'center' : 'left',
      paddingTop: 16,
      paddingBottom: 16,
      items: type === 'list' ? ['Item 1', 'Item 2'] : [],
      imagePosition: type === 'card' ? 'top' : 'left',
      aspectRatio: '1:1',
      bgColor: type === 'card' ? '#FFD60A' : type === 'cardsGrid' ? '#38D399' : undefined,
      borderColor: '#14261C',
      borderStyle: 'none',
      borderRadius: 22,
      badgeText: type === 'card' ? 'NOVIDADE' : '',
      badgeBgColor: '#D9480F',
      badgeTextColor: '#FFFFFF',
      highlightText: '',
      ctaText: '',
      ctaUrl: '',
      ctaBgColor: '#14261C',
      ctaTextColor: '#FFFFFF',
      imageCutout: false,
      gridColumns: 3,
      gridItems: type === 'cardsGrid' ? defaultGridItems : undefined
    };

    setState(prev => ({ ...prev, blocks: [...prev.blocks, newBlock] }));
    onSelectBlock?.(id);
    setTimeout(() => onBlockFocus?.(id), 80);
  };

  const applyStarterPreset = (preset: 'colorfulCards' | 'classic') => {
    setConfirmPreset(null);
    if (preset === 'classic') {
      setState(prev => ({
        ...prev,
        subject: 'Sua Nova Campanha está Pronta!',
        templateBgColor: '#f4f4f4',
        blocks: [
          { id: 'c1', type: 'text', title: 'Bem-vindo ao Futuro do Marketing', content: 'Crie campanhas incríveis em minutos usando blocos visuais, GIFs animados e sua identidade de marca.', fontSize: '16', fontColor: '#333333', textAlign: 'left', paddingTop: 20, paddingBottom: 20 },
          { id: 'c2', type: 'button', buttonText: 'Começar Agora', url: 'https://easymailmkt.com', textAlign: 'center', paddingTop: 24, paddingBottom: 24 }
        ]
      }));
      return;
    }

    setState(prev => ({
      ...prev,
      subject: 'Muita novidade para celebrar com você!',
      templateBgColor: '#FFFDF5',
      blocks: [
        {
          id: 'p1',
          type: 'card',
          bgColor: '#CBE2FF',
          fontColor: '#0A2E6E',
          borderStyle: 'dashed',
          borderColor: '#5B9BFF',
          borderRadius: 22,
          badgeText: 'PRESENTE DE BOAS-VINDAS',
          badgeBgColor: '#0A2E6E',
          badgeTextColor: '#FFFFFF',
          highlightText: 'MUITO PARA CELEBRAR',
          title: 'Um resumo especial para você',
          content: 'Insira aqui um GIF animado ou uma arte com recorte transparente PNG para destacar sua campanha.',
          ctaText: 'Resgatar Agora',
          ctaUrl: 'https://',
          ctaBgColor: '#0A2E6E',
          ctaTextColor: '#FFFFFF',
          textAlign: 'center',
          fontSize: '15',
          paddingTop: 12,
          paddingBottom: 12,
          imagePosition: 'top',
          imageCutout: true
        },
        {
          id: 'p2',
          type: 'card',
          bgColor: '#FF6B00',
          fontColor: '#14261C',
          borderStyle: 'none',
          borderRadius: 22,
          highlightText: '50% OFF',
          title: 'APENAS ESTA SEMANA',
          content: 'Use este card de alto impacto para números grandes, datas comemorativas ou lançamentos.',
          textAlign: 'center',
          fontSize: '15',
          paddingTop: 12,
          paddingBottom: 12
        },
        {
          id: 'p3',
          type: 'cardsGrid',
          bgColor: '#38D399',
          fontColor: '#FFFFFF',
          borderRadius: 22,
          title: 'Destaques da Temporada',
          content: 'Edições limitadas escolhidas para você',
          gridColumns: 3,
          paddingTop: 12,
          paddingBottom: 16,
          gridItems: [
            { id: 'm1', title: 'Combo Verão', subtitle: 'Novo', bgColor: '#0D47A1', textColor: '#FFFFFF' },
            { id: 'm2', title: 'Wrap Especial', subtitle: 'Favorito', bgColor: '#FF2E1F', textColor: '#FFFFFF' },
            { id: 'm3', title: 'Café Gelado', subtitle: 'Limitado', bgColor: '#F77F00', textColor: '#FFFFFF' }
          ]
        }
      ]
    }));
  };

  const removeBlock = (id: string) => {
    setState(prev => ({ ...prev, blocks: prev.blocks.filter(b => b.id !== id) }));
    if (selectedBlockId === id) {
      onSelectBlock?.(null);
    }
  };

  const duplicateBlock = (block: EmailBlock) => {
    const copy: EmailBlock = {
      ...JSON.parse(JSON.stringify(block)),
      id: 'blk_' + Math.random().toString(36).slice(2, 10)
    };
    setState(prev => {
      const idx = prev.blocks.findIndex(b => b.id === block.id);
      const next = [...prev.blocks];
      next.splice(idx + 1, 0, copy);
      return { ...prev, blocks: next };
    });
    onSelectBlock?.(copy.id);
    setTimeout(() => onBlockFocus?.(copy.id), 60);
  };

  const moveBlock = (id: string, direction: 'up' | 'down') => {
    setState(prev => {
      const index = prev.blocks.findIndex(b => b.id === id);
      if (index === -1) return prev;
      if (direction === 'up' && index === 0) return prev;
      if (direction === 'down' && index === prev.blocks.length - 1) return prev;
      const newBlocks = [...prev.blocks];
      const neighborIndex = direction === 'up' ? index - 1 : index + 1;
      [newBlocks[index], newBlocks[neighborIndex]] = [newBlocks[neighborIndex], newBlocks[index]];
      return { ...prev, blocks: newBlocks };
    });
    onSelectBlock?.(id);
    setTimeout(() => onBlockFocus?.(id), 60);
  };

  const updateBlock = (id: string, updates: Partial<EmailBlock>) => {
    setState(prev => ({
      ...prev,
      blocks: prev.blocks.map(b => b.id === id ? { ...b, ...updates } : b)
    }));
  };

  const updateGridItem = (block: EmailBlock, itemId: string, updates: Partial<GridCardItem>) => {
    const nextItems = (block.gridItems || []).map(item =>
      item.id === itemId ? { ...item, ...updates } : item
    );
    updateBlock(block.id, { gridItems: nextItems });
  };

  const moveGridItem = (blockId: string, itemId: string, direction: 'left' | 'right') => {
    setState(prev => ({
      ...prev,
      blocks: prev.blocks.map(b => {
        if (b.id !== blockId) return b;
        const items = [...(b.gridItems || [])];
        const idx = items.findIndex(it => it.id === itemId);
        if (idx === -1) return b;
        const target = direction === 'left' ? idx - 1 : idx + 1;
        if (target < 0 || target >= items.length) return b;
        [items[idx], items[target]] = [items[target], items[idx]];
        return { ...b, gridItems: items };
      })
    }));
  };

  const removeGridItem = (blockId: string, itemId: string) => {
    setState(prev => ({
      ...prev,
      blocks: prev.blocks.map(b => {
        if (b.id !== blockId) return b;
        const items = (b.gridItems || []).filter(it => it.id !== itemId);
        if (items.length === 0) return b;
        return { ...b, gridItems: items, gridColumns: items.length <= 2 ? 2 : 3 };
      })
    }));
  };

  const setGridCount = (block: EmailBlock, cols: 2 | 3) => {
    const current = block.gridItems || [];
    let next = [...current];
    if (cols === 3 && next.length < 3) {
      next.push({
        id: 'g_' + Math.random().toString(36).slice(2, 6),
        title: 'Novo Card',
        subtitle: 'Subtítulo',
        bgColor: '#F77F00',
        textColor: '#FFFFFF'
      });
    }
    updateBlock(block.id, { gridColumns: cols, gridItems: next.slice(0, cols) });
  };

  const blockLabel = (type: BlockType) => {
    const labels: Record<BlockType, string> = {
      text: 'Texto',
      image: 'Imagem / GIF',
      button: 'Botão CTA',
      list: 'Lista',
      quote: 'Citação',
      imageText: 'Imagem + Texto',
      card: 'Card Colorido',
      cardsGrid: 'Grade de Cards'
    };
    return labels[type] || type;
  };

  return (
    <div className="space-y-5 bg-[#0D2330] p-3.5 sm:p-5 rounded-2xl border border-white/10">
      {/* Abas simplificadas do Editor */}
      <div className="grid grid-cols-2 gap-1.5 p-1 bg-black/30 rounded-xl border border-white/5">
        <button
          onClick={() => setEditorTab('blocks')}
          className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
            editorTab === 'blocks'
              ? 'bg-brand-green text-black'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          Blocos & Design
        </button>
        <button
          onClick={() => setEditorTab('brand')}
          className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
            editorTab === 'brand'
              ? 'bg-brand-blue text-black'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          Cliente & Marca
        </button>
      </div>

      {mediaNotice && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-amber-200 text-xs flex items-start justify-between gap-2">
          <span>{mediaNotice}</span>
          <button onClick={() => setMediaNotice(null)} className="text-amber-300 font-bold px-1">×</button>
        </div>
      )}

      {editorTab === 'blocks' ? (
        <div className="space-y-6">
          {/* Assunto & Fundo */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs text-gray-400 font-semibold block">Assunto do E-mail</label>
              <input
                type="text"
                value={state.subject}
                onChange={e => setState(p => ({ ...p, subject: e.target.value }))}
                placeholder="Ex: Novidades desta semana"
                className="w-full bg-brand-bg border border-white/10 px-3 py-2.5 rounded-xl text-sm text-white outline-none focus:border-brand-green transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-gray-400 font-semibold block">Fundo do E-mail</label>
                <div className="flex gap-2 items-center bg-brand-bg px-2.5 py-1.5 rounded-xl border border-white/10">
                  <input
                    type="color"
                    value={state.templateBgColor}
                    onChange={e => setState(prev => ({ ...prev, templateBgColor: e.target.value }))}
                    className="w-7 h-7 rounded bg-transparent cursor-pointer border-none p-0"
                  />
                  <input
                    type="text"
                    value={state.templateBgColor}
                    onChange={e => setState(prev => ({ ...prev, templateBgColor: e.target.value }))}
                    className="flex-1 bg-transparent border-none text-xs outline-none font-mono uppercase text-white min-w-0"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-gray-400 font-semibold block">Modelos Prontos</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmPreset('colorfulCards')}
                    className="py-2 px-2 rounded-xl bg-white/5 hover:bg-brand-green/15 border border-white/10 text-[11px] font-semibold text-white transition-colors truncate"
                    title="Carregar estrutura com cards coloridos"
                  >
                    Cards Cores
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmPreset('classic')}
                    className="py-2 px-2 rounded-xl bg-white/5 hover:bg-brand-blue/15 border border-white/10 text-[11px] font-semibold text-white transition-colors truncate"
                    title="Carregar estrutura clássica"
                  >
                    Clássico
                  </button>
                </div>
              </div>
            </div>

            {confirmPreset && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-400/30 flex items-center justify-between gap-2 text-xs">
                <span className="text-amber-100">Substituir blocos atuais?</span>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => setConfirmPreset(null)} className="px-2 py-1 rounded-lg text-gray-300 hover:bg-white/10">Cancelar</button>
                  <button type="button" onClick={() => applyStarterPreset(confirmPreset)} className="px-2.5 py-1 rounded-lg bg-brand-green text-black font-bold">Substituir</button>
                </div>
              </div>
            )}
          </div>

          <div className="h-px bg-white/10" />

          {/* Lista de Blocos */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Estrutura ({state.blocks.length} blocos)</h2>
              <span className="text-[11px] text-gray-400">Clique no bloco ou no preview</span>
            </div>

            <div className="space-y-3">
              {state.blocks.map((block, idx) => {
                const mediaMode = mediaModeByBlock[block.id] || 'upload';
                const isSelected = selectedBlockId === block.id;
                const isCollapsed = collapsedBlocks.has(block.id) && !isSelected;

                return (
                  <div
                    key={block.id}
                    id={`editor-block-${block.id}`}
                    onClick={() => {
                      onSelectBlock?.(block.id);
                      onBlockFocus?.(block.id);
                    }}
                    className={`p-4 rounded-xl space-y-3.5 transition-colors border ${
                      isSelected
                        ? 'bg-black/40 border-brand-green shadow-lg shadow-brand-green/10'
                        : 'bg-black/25 border-white/10 hover:border-white/25'
                    }`}
                  >
                    {/* Cabeçalho do Bloco */}
                    <div className="flex justify-between items-center gap-2 cursor-pointer">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            if (isSelected && collapsedBlocks.has(block.id)) {
                              setCollapsedBlocks(p => {
                                const n = new Set(p);
                                n.delete(block.id);
                                return n;
                              });
                            } else {
                              toggleCollapseBlock(block.id);
                            }
                          }}
                          className="text-gray-400 hover:text-white text-xs w-5 h-5 flex items-center justify-center rounded hover:bg-white/10"
                          title={isCollapsed ? 'Expandir bloco' : 'Recolher bloco'}
                        >
                          {isCollapsed ? '▸' : '▾'}
                        </button>
                        <span className={`text-xs font-bold truncate ${isSelected ? 'text-brand-green' : 'text-brand-blue'}`}>
                          {idx + 1}. {blockLabel(block.type)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => moveBlock(block.id, 'up')}
                          disabled={idx === 0}
                          className="p-1.5 hover:bg-white/10 rounded-lg text-gray-300 disabled:opacity-30"
                          title="Mover para cima"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m18 15-6-6-6 6"/></svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => moveBlock(block.id, 'down')}
                          disabled={idx === state.blocks.length - 1}
                          className="p-1.5 hover:bg-white/10 rounded-lg text-gray-300 disabled:opacity-30"
                          title="Mover para baixo"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateBlock(block)}
                          className="p-1.5 hover:bg-white/10 rounded-lg text-gray-300 text-xs"
                          title="Duplicar bloco"
                        >
                          ⧉
                        </button>
                        <button
                          type="button"
                          onClick={() => removeBlock(block.id)}
                          className="p-1.5 hover:bg-red-500/20 text-red-400 rounded-lg text-xs font-bold"
                          title="Remover bloco"
                        >
                          ×
                        </button>
                      </div>
                    </div>

                    {!isCollapsed && (
                      <div className="space-y-3.5">
                    {/* Campos específicos do Card Colorido */}
                    {block.type === 'card' && (
                      <div className="space-y-3" onClick={e => e.stopPropagation()}>
                        <p className="text-[11px] text-gray-400 bg-white/[0.04] px-2.5 py-1.5 rounded-lg">
                          Caixa destacada com cor de fundo, selo no topo, número grande, GIF/arte recortada e botão.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="text-[11px] text-gray-400 block mb-1">Fundo do Card</label>
                            <div className="flex items-center gap-1.5 bg-brand-bg px-2 py-1 rounded-lg border border-white/10">
                              <input type="color" value={block.bgColor || '#FFD60A'} onChange={e => updateBlock(block.id, { bgColor: e.target.value })} className="w-6 h-6 bg-transparent border-0 cursor-pointer flex-shrink-0" />
                              <input type="text" value={block.bgColor || '#FFD60A'} onChange={e => updateBlock(block.id, { bgColor: e.target.value })} className="w-full min-w-0 bg-transparent text-[11px] font-mono outline-none" />
                            </div>
                          </div>
                          <div>
                            <label className="text-[11px] text-gray-400 block mb-1">Cor do Texto</label>
                            <div className="flex items-center gap-1.5 bg-brand-bg px-2 py-1 rounded-lg border border-white/10">
                              <input type="color" value={block.fontColor || '#14261C'} onChange={e => updateBlock(block.id, { fontColor: e.target.value })} className="w-6 h-6 bg-transparent border-0 cursor-pointer flex-shrink-0" />
                              <input type="text" value={block.fontColor || '#14261C'} onChange={e => updateBlock(block.id, { fontColor: e.target.value })} className="w-full min-w-0 bg-transparent text-[11px] font-mono outline-none" />
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          <div>
                            <label className="text-[11px] text-gray-400 block mb-1">Borda</label>
                            <select
                              value={block.borderStyle || 'none'}
                              onChange={e => updateBlock(block.id, { borderStyle: e.target.value as 'none' | 'solid' | 'dashed' })}
                              className="w-full bg-brand-bg border border-white/10 px-2 py-1.5 rounded-lg text-xs outline-none"
                            >
                              <option value="none">Sem borda</option>
                              <option value="solid">Sólida</option>
                              <option value="dashed">Tracejada</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[11px] text-gray-400 block mb-1">Cor Borda</label>
                            <input type="color" value={block.borderColor || '#14261C'} onChange={e => updateBlock(block.id, { borderColor: e.target.value })} className="w-full h-8 bg-brand-bg border border-white/10 rounded-lg cursor-pointer p-0.5" />
                          </div>
                          <div>
                            <label className="text-[11px] text-gray-400 block mb-1">Canto (px)</label>
                            <input type="number" min={0} max={40} value={block.borderRadius ?? 22} onChange={e => updateBlock(block.id, { borderRadius: parseInt(e.target.value) || 0 })} className="w-full bg-brand-bg border border-white/10 px-2 py-1.5 rounded-lg text-xs text-center tabular-nums" />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div className="col-span-2">
                            <label className="text-[11px] text-gray-400 block mb-1">Selo/Tag (opcional)</label>
                            <div className="flex gap-1">
                              <input
                                type="text"
                                value={block.badgeText || ''}
                                onChange={e => updateBlock(block.id, { badgeText: e.target.value })}
                                placeholder="Ex: DIA ESPECIAL"
                                className="w-full bg-brand-bg border border-white/10 px-2.5 py-1.5 rounded-lg text-xs outline-none"
                              />
                              {block.badgeText && (
                                <button type="button" onClick={() => updateBlock(block.id, { badgeText: '' })} className="px-2 rounded-lg bg-white/5 hover:bg-red-500/20 text-gray-400 hover:text-red-300 text-xs" title="Limpar selo">×</button>
                              )}
                            </div>
                          </div>
                          <div>
                            <label className="text-[11px] text-gray-400 block mb-1">Cor Selo</label>
                            <input type="color" value={block.badgeBgColor || '#D9480F'} onChange={e => updateBlock(block.id, { badgeBgColor: e.target.value })} className="w-full h-8 bg-brand-bg border border-white/10 rounded-lg cursor-pointer p-0.5" />
                          </div>
                        </div>

                        <div>
                          <label className="text-[11px] text-gray-400 block mb-1">Número / Destaque Gigante (opcional)</label>
                          <div className="flex gap-1">
                            <input
                              type="text"
                              value={block.highlightText || ''}
                              onChange={e => updateBlock(block.id, { highlightText: e.target.value })}
                              placeholder="Ex: R$ 1,75 MILHÃO ou 50% OFF"
                              className="w-full bg-brand-bg border border-white/10 px-2.5 py-1.5 rounded-lg text-xs font-bold outline-none"
                            />
                            {block.highlightText && (
                              <button type="button" onClick={() => updateBlock(block.id, { highlightText: '' })} className="px-2 rounded-lg bg-white/5 hover:bg-red-500/20 text-gray-400 hover:text-red-300 text-xs" title="Limpar destaque">×</button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Campos de texto padrão */}
                    {(block.type === 'text' || block.type === 'imageText' || block.type === 'quote' || block.type === 'list' || block.type === 'card') && (
                      <div className="space-y-2.5" onClick={e => e.stopPropagation()}>
                        <input
                          className="w-full bg-brand-bg border border-white/10 px-2.5 py-2 rounded-lg text-xs font-semibold outline-none focus:border-brand-blue"
                          value={block.title || ''}
                          onChange={e => updateBlock(block.id, { title: e.target.value })}
                          placeholder={block.type === 'quote' ? 'Autor da citação' : 'Título'}
                        />
                        {block.type === 'list' && (
                          <textarea
                            className="w-full bg-brand-bg border border-white/10 text-xs outline-none p-2.5 rounded-lg resize-none focus:border-brand-blue"
                            rows={2}
                            value={block.subtitle || ''}
                            onChange={e => updateBlock(block.id, { subtitle: e.target.value })}
                            placeholder="Subtítulo antes da lista (opcional — se vazio, não aparece no e-mail)"
                          />
                        )}
                        {block.type !== 'list' && (
                          <textarea
                            className="w-full bg-brand-bg border border-white/10 text-xs outline-none p-2.5 rounded-lg resize-none focus:border-brand-blue"
                            rows={3}
                            value={block.content || ''}
                            onChange={e => updateBlock(block.id, { content: e.target.value })}
                            placeholder="Escreva o conteúdo..."
                          />
                        )}
                        {block.type === 'list' && (
                          <div className="space-y-2">
                            {(block.items || []).map((item, i) => (
                              <div key={i} className="flex gap-2">
                                <input
                                  className="flex-1 bg-brand-bg border border-white/10 text-xs px-2.5 py-1.5 rounded-lg outline-none"
                                  value={item}
                                  onChange={e => {
                                    const newItems = [...(block.items || [])];
                                    newItems[i] = e.target.value;
                                    updateBlock(block.id, { items: newItems });
                                  }}
                                />
                                <button onClick={() => updateBlock(block.id, { items: (block.items || []).filter((_, j) => j !== i) })} className="text-red-400 px-2 text-xs">×</button>
                              </div>
                            ))}
                            <button onClick={() => updateBlock(block.id, { items: [...(block.items || []), 'Novo Item'] })} className="text-xs font-semibold text-brand-green">+ Adicionar Item</button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Botão interno do Card */}
                    {block.type === 'card' && (
                      <div className="space-y-2" onClick={e => e.stopPropagation()}>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex gap-1">
                            <input
                              className="w-full bg-brand-bg border border-white/10 px-2.5 py-1.5 text-xs rounded-lg outline-none"
                              value={block.ctaText || ''}
                              onChange={e => updateBlock(block.id, { ctaText: e.target.value })}
                              placeholder="Botão no card (opcional)"
                            />
                            {block.ctaText && (
                              <button type="button" onClick={() => updateBlock(block.id, { ctaText: '', ctaUrl: '' })} className="px-2 rounded-lg bg-white/5 hover:bg-red-500/20 text-gray-400 hover:text-red-300 text-xs" title="Remover botão do card">×</button>
                            )}
                          </div>
                          <input
                            className="bg-brand-bg border border-white/10 px-2.5 py-1.5 text-xs rounded-lg outline-none"
                            value={block.ctaUrl || ''}
                            onChange={e => updateBlock(block.id, { ctaUrl: e.target.value })}
                            placeholder="Link do botão (https://...)"
                          />
                        </div>
                        {block.ctaText && (
                          <div className="grid grid-cols-2 gap-2">
                            <div className="flex items-center gap-1.5 bg-brand-bg px-2 py-1 rounded-lg border border-white/10">
                              <input type="color" value={block.ctaBgColor || '#14261C'} onChange={e => updateBlock(block.id, { ctaBgColor: e.target.value })} className="w-5 h-5 bg-transparent border-0 cursor-pointer" />
                              <span className="text-[11px] text-gray-400">Cor Botão</span>
                            </div>
                            <div className="flex items-center gap-1.5 bg-brand-bg px-2 py-1 rounded-lg border border-white/10">
                              <input type="color" value={block.ctaTextColor || '#FFFFFF'} onChange={e => updateBlock(block.id, { ctaTextColor: e.target.value })} className="w-5 h-5 bg-transparent border-0 cursor-pointer" />
                              <span className="text-[11px] text-gray-400">Cor Texto</span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Grade de Cards (2 ou 3 colunas) */}
                    {block.type === 'cardsGrid' && (
                      <div className="space-y-3" onClick={e => e.stopPropagation()}>
                        <p className="text-[11px] text-gray-400 bg-white/[0.04] px-2.5 py-1.5 rounded-lg">
                          Vitrine com 2 ou 3 mini-cards coloridos lado a lado (empilham no celular). Edite cada card abaixo.
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[11px] text-gray-400 block mb-1">Fundo da Seção</label>
                            <div className="flex items-center gap-1.5 bg-brand-bg px-2 py-1 rounded-lg border border-white/10">
                              <input type="color" value={block.bgColor && block.bgColor !== 'transparent' ? block.bgColor : '#38D399'} onChange={e => updateBlock(block.id, { bgColor: e.target.value })} className="w-6 h-6 bg-transparent border-0 cursor-pointer" />
                              <input type="text" value={block.bgColor || '#38D399'} onChange={e => updateBlock(block.id, { bgColor: e.target.value })} className="w-full bg-transparent text-[11px] font-mono outline-none" />
                            </div>
                          </div>
                          <div>
                            <label className="text-[11px] text-gray-400 block mb-1">Colunas</label>
                            <div className="grid grid-cols-2 gap-1 bg-brand-bg p-1 rounded-lg border border-white/10">
                              <button onClick={() => setGridCount(block, 2)} className={`py-1 rounded text-xs font-bold ${block.gridColumns === 2 ? 'bg-brand-blue text-black' : 'text-gray-400'}`}>2</button>
                              <button onClick={() => setGridCount(block, 3)} className={`py-1 rounded text-xs font-bold ${block.gridColumns !== 2 ? 'bg-brand-blue text-black' : 'text-gray-400'}`}>3</button>
                            </div>
                          </div>
                        </div>

                        <input
                          className="w-full bg-brand-bg border border-white/10 px-2.5 py-1.5 text-xs font-semibold rounded-lg outline-none"
                          value={block.title || ''}
                          onChange={e => updateBlock(block.id, { title: e.target.value })}
                          placeholder="Título da seção"
                        />
                        <input
                          className="w-full bg-brand-bg border border-white/10 px-2.5 py-1.5 text-xs rounded-lg outline-none"
                          value={block.content || ''}
                          onChange={e => updateBlock(block.id, { content: e.target.value })}
                          placeholder="Subtítulo"
                        />

                        <div className="space-y-2 pt-1">
                          <p className="text-[11px] text-gray-400">
                            Imagem dos Mini-Cards: ideal 200×200px (quadrada/redonda) · até 650KB na nuvem ou 2,5MB local.
                          </p>
                          {(block.gridItems || []).map((item, gIdx, arr) => (
                            <div key={item.id} className="p-2.5 rounded-lg bg-brand-bg border border-white/10 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-brand-green">Mini-Card {gIdx + 1}</span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={gIdx === 0}
                                    onClick={() => moveGridItem(block.id, item.id, 'left')}
                                    className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/15 text-[11px] text-gray-300 disabled:opacity-30"
                                    title="Mover card para esquerda/cima"
                                  >
                                    ←
                                  </button>
                                  <button
                                    type="button"
                                    disabled={gIdx === arr.length - 1}
                                    onClick={() => moveGridItem(block.id, item.id, 'right')}
                                    className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/15 text-[11px] text-gray-300 disabled:opacity-30"
                                    title="Mover card para direita/baixo"
                                  >
                                    →
                                  </button>
                                  <input type="color" title="Cor do card" value={item.bgColor} onChange={e => updateGridItem(block, item.id, { bgColor: e.target.value })} className="w-5 h-5 bg-transparent border-0 cursor-pointer" />
                                  <input type="color" title="Cor do texto" value={item.textColor} onChange={e => updateGridItem(block, item.id, { textColor: e.target.value })} className="w-5 h-5 bg-transparent border-0 cursor-pointer" />
                                  {arr.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => removeGridItem(block.id, item.id)}
                                      className="px-1.5 py-0.5 rounded bg-red-500/15 hover:bg-red-500/30 text-[11px] font-bold text-red-300"
                                      title="Excluir este Mini-Card"
                                    >
                                      ×
                                    </button>
                                  )}
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                <input className="bg-black/30 border border-white/10 px-2 py-1 rounded text-xs outline-none" value={item.title} onChange={e => updateGridItem(block, item.id, { title: e.target.value })} placeholder="Título" />
                                <input className="bg-black/30 border border-white/10 px-2 py-1 rounded text-xs outline-none" value={item.subtitle || ''} onChange={e => updateGridItem(block, item.id, { subtitle: e.target.value })} placeholder="Subtítulo" />
                              </div>
                              <input className="w-full bg-black/30 border border-white/10 px-2 py-1 rounded text-xs outline-none" value={item.imageUrl || ''} onChange={e => updateGridItem(block, item.id, { imageUrl: e.target.value })} placeholder="URL da imagem ou GIF..." />
                              <input type="file" accept="image/gif,image/png,image/jpeg,image/webp" onChange={e => handleMediaUpload(e, dataUrl => updateGridItem(block, item.id, { imageUrl: dataUrl }))} className="block w-full text-[11px] text-gray-400 file:mr-2 file:py-1 file:px-2 file:rounded-lg file:bg-white/10 file:text-white file:border-0" />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Mídia (Imagem, GIF ou Arte Recortada PNG) para Image, ImageText e Card */}
                    {(block.type === 'image' || block.type === 'imageText' || block.type === 'card') && (
                      <div className="space-y-2.5 pt-1" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-gray-400 font-semibold">Imagem, GIF ou Arte Recortada</span>
                          <div className="flex bg-brand-bg p-0.5 rounded-lg border border-white/10">
                            <button
                              onClick={() => setMediaModeByBlock(p => ({ ...p, [block.id]: 'upload' }))}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${mediaMode === 'upload' ? 'bg-white/15 text-white' : 'text-gray-400'}`}
                            >
                              Upload
                            </button>
                            <button
                              onClick={() => setMediaModeByBlock(p => ({ ...p, [block.id]: 'url' }))}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${mediaMode === 'url' ? 'bg-brand-blue/25 text-brand-blue' : 'text-gray-400'}`}
                            >
                              URL / Link
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-gray-400 bg-white/[0.03] px-2.5 py-1.5 rounded-lg border border-white/5">
                          {block.type === 'image'
                            ? 'Tamanho ideal: 536px largura (1:1 → 536×536 · 16:9 → 536×302 · 4:3 → 536×402px) · até 650KB (nuvem) / 2,5MB (local).'
                            : block.type === 'imageText'
                            ? 'Tamanho ideal: 260×260px ou 300×240px · até 650KB (nuvem) / 2,5MB (local).'
                            : 'Tamanho ideal: 460×280px (topo/base) ou 220×220px (esq/dir) · até 650KB (nuvem) / 2,5MB (local).'}
                        </p>

                        {mediaMode === 'upload' ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="file"
                              accept="image/gif,image/png,image/jpeg,image/webp"
                              onChange={e => handleMediaUpload(e, dataUrl => updateBlock(block.id, { url: dataUrl }))}
                              className="block w-full text-[11px] text-gray-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:bg-white/10 file:text-white file:border-0 hover:file:bg-white/20"
                            />
                            {block.url && (
                              <button onClick={() => updateBlock(block.id, { url: '' })} className="text-[11px] text-red-400 px-2 py-1 rounded hover:bg-red-500/10 whitespace-nowrap">Remover</button>
                            )}
                          </div>
                        ) : (
                          <input
                            type="url"
                            value={block.url || ''}
                            onChange={e => updateBlock(block.id, { url: e.target.value })}
                            placeholder="Cole o link da imagem ou GIF (.gif, .png, .jpg)..."
                            className="w-full bg-brand-bg border border-white/10 px-2.5 py-2 rounded-lg text-xs outline-none focus:border-brand-blue"
                          />
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 bg-brand-bg/70 p-2.5 rounded-lg border border-white/5">
                          <label className="flex items-center gap-2 text-[11px] text-gray-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!block.imageCutout}
                              onChange={e => updateBlock(block.id, { imageCutout: e.target.checked })}
                              className="accent-brand-green"
                            />
                            Arte recortada (sem bordas)
                          </label>

                          {(block.type === 'imageText' || block.type === 'card') && (
                            <div className="flex items-center gap-1">
                              <span className="text-[11px] text-gray-400 mr-1">Posição:</span>
                              {(block.type === 'card' ? (['top', 'bottom', 'left', 'right'] as const) : (['left', 'right'] as const)).map(pos => (
                                <button
                                  key={pos}
                                  onClick={() => updateBlock(block.id, { imagePosition: pos })}
                                  className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                    block.imagePosition === pos ? 'bg-brand-blue text-black' : 'bg-white/5 text-gray-400 hover:text-white'
                                  }`}
                                >
                                  {pos === 'top' ? 'Topo' : pos === 'bottom' ? 'Base' : pos === 'left' ? 'Esq' : 'Dir'}
                                </button>
                              ))}
                            </div>
                          )}

                          {block.type === 'image' && (
                            <div className="flex items-center gap-1">
                              {(['1:1', '16:9', '4:3'] as const).map(ratio => (
                                <button
                                  key={ratio}
                                  onClick={() => updateBlock(block.id, { aspectRatio: ratio })}
                                  className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                    block.aspectRatio === ratio ? 'bg-brand-green text-black' : 'bg-white/5 text-gray-400'
                                  }`}
                                >
                                  {ratio}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {block.type === 'imageText' && (
                          <div className="bg-brand-bg/70 p-2.5 rounded-lg border border-white/5 space-y-2">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-gray-300 font-semibold">Compactar / Cortar Altura</span>
                              <span className="font-mono text-brand-blue font-bold tabular-nums">
                                {block.imageMaxHeight && block.imageMaxHeight > 0 ? `${block.imageMaxHeight}px` : 'Original'}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-1">
                              {[
                                { label: 'Original', val: 0 },
                                { label: '280px', val: 280 },
                                { label: '220px', val: 220 },
                                { label: '180px', val: 180 },
                                { label: '140px', val: 140 }
                              ].map(preset => {
                                const isCurrent = (block.imageMaxHeight || 0) === preset.val;
                                return (
                                  <button
                                    key={preset.val}
                                    type="button"
                                    onClick={() => updateBlock(block.id, { imageMaxHeight: preset.val || undefined })}
                                    className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                                      isCurrent ? 'bg-brand-blue text-black' : 'bg-white/5 text-gray-400 hover:text-white'
                                    }`}
                                  >
                                    {preset.label}
                                  </button>
                                );
                              })}
                            </div>

                            <input
                              type="range"
                              min={100}
                              max={420}
                              step={10}
                              value={block.imageMaxHeight || 240}
                              onChange={e => updateBlock(block.id, { imageMaxHeight: parseInt(e.target.value) || 240 })}
                              className="w-full accent-brand-blue cursor-pointer"
                            />

                            {block.imageMaxHeight && block.imageMaxHeight > 0 && (
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                                <div className="flex items-center gap-1">
                                  <span className="text-[11px] text-gray-400 mr-1">Enquadrar:</span>
                                  {(['top', 'center', 'bottom'] as const).map(pos => (
                                    <button
                                      key={pos}
                                      type="button"
                                      onClick={() => updateBlock(block.id, { imageCropPosition: pos })}
                                      className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                        (block.imageCropPosition || 'center') === pos ? 'bg-brand-green text-black' : 'bg-white/5 text-gray-400 hover:text-white'
                                      }`}
                                    >
                                      {pos === 'top' ? 'Topo' : pos === 'center' ? 'Centro' : 'Base'}
                                    </button>
                                  ))}
                                </div>

                                {block.url && (
                                  <button
                                    type="button"
                                    disabled={croppingBlockId === block.id}
                                    onClick={async () => {
                                      try {
                                        setCroppingBlockId(block.id);
                                        setMediaNotice(null);
                                        const cropped = await cropImageToHeight(
                                          block.url || '',
                                          block.imageMaxHeight || 220,
                                          block.imageCropPosition || 'center'
                                        );
                                        updateBlock(block.id, { url: cropped, imageMaxHeight: undefined });
                                        setMediaNotice('Imagem recortada definitivamente e pronta para Gmail!');
                                      } catch (err: any) {
                                        setMediaNotice(err?.message || 'Não foi possível recortar esta imagem.');
                                      } finally {
                                        setCroppingBlockId(null);
                                      }
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-brand-green/20 hover:bg-brand-green/30 border border-brand-green/40 text-brand-green text-[11px] font-bold transition-colors disabled:opacity-50"
                                    title="Recorta o arquivo de verdade para funcionar 100% no Gmail sem esticar"
                                  >
                                    {croppingBlockId === block.id ? 'Recortando...' : 'Aplicar recorte p/ Gmail'}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Botão padrão */}
                    {block.type === 'button' && (
                      <div className="space-y-2.5" onClick={e => e.stopPropagation()}>
                        <div className="grid grid-cols-2 gap-2">
                          <input className="bg-brand-bg border border-white/10 px-2.5 py-2 text-xs rounded-lg outline-none" value={block.buttonText || ''} onChange={e => updateBlock(block.id, { buttonText: e.target.value })} placeholder="Texto do Botão" />
                          <input className="bg-brand-bg border border-white/10 px-2.5 py-2 text-xs rounded-lg outline-none" value={block.url || ''} onChange={e => updateBlock(block.id, { url: e.target.value })} placeholder="Link URL (https://...)" />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[11px] text-gray-400 block mb-1">Cor do Botão</label>
                            <div className="flex items-center gap-1.5 bg-brand-bg px-2 py-1 rounded-lg border border-white/10">
                              <input
                                type="color"
                                value={block.ctaBgColor || block.bgColor || activeBrand.secondaryColor || '#00CFFF'}
                                onChange={e => updateBlock(block.id, { ctaBgColor: e.target.value, bgColor: e.target.value })}
                                className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                              />
                              <input
                                type="text"
                                value={block.ctaBgColor || block.bgColor || activeBrand.secondaryColor || '#00CFFF'}
                                onChange={e => updateBlock(block.id, { ctaBgColor: e.target.value, bgColor: e.target.value })}
                                className="w-full bg-transparent text-[11px] font-mono uppercase outline-none"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-[11px] text-gray-400 block mb-1">Cor do Texto</label>
                            <div className="flex items-center gap-1.5 bg-brand-bg px-2 py-1 rounded-lg border border-white/10">
                              <input
                                type="color"
                                value={block.ctaTextColor || '#FFFFFF'}
                                onChange={e => updateBlock(block.id, { ctaTextColor: e.target.value })}
                                className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                              />
                              <input
                                type="text"
                                value={block.ctaTextColor || '#FFFFFF'}
                                onChange={e => updateBlock(block.id, { ctaTextColor: e.target.value })}
                                className="w-full bg-transparent text-[11px] font-mono uppercase outline-none"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Controles tipográficos e espaçamento */}
                    <div className="pt-2.5 border-t border-white/5 space-y-2.5" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-gray-400 w-10">Fonte</span>
                        <select
                          value={block.fontFamily || ''}
                          onChange={e => updateBlock(block.id, { fontFamily: e.target.value || undefined })}
                          className="flex-1 min-w-0 bg-brand-bg border border-white/10 px-2 py-1 rounded-lg text-[11px] text-white outline-none focus:border-brand-blue"
                          title="Fonte deste bloco"
                        >
                          <option value="">Padrão da Marca ({activeBrand.fontFamily})</option>
                          {PRESET_FONTS.map(f => (
                            <option key={f.value} value={f.value}>{f.name}</option>
                          ))}
                        </select>
                      </div>

                      {(() => {
                        const hasTitle = block.type === 'text' || block.type === 'imageText' || block.type === 'list' || block.type === 'card' || block.type === 'cardsGrid' || block.type === 'quote';
                        const defaultTitleSize =
                          block.type === 'text' ? '22' :
                          block.type === 'list' ? '20' :
                          block.type === 'imageText' ? '18' :
                          block.type === 'card' ? '22' :
                          block.type === 'cardsGrid' ? '24' : '14';
                        const defaultTitleColor =
                          block.type === 'card'
                            ? (block.fontColor || '#14261C')
                            : block.type === 'cardsGrid'
                            ? (block.fontColor || '#FFFFFF')
                            : (activeBrand.primaryColor || '#00E6A8');
                        const defaultTextSize =
                          block.type === 'quote' ? '18' :
                          block.type === 'cardsGrid' ? '13' :
                          block.type === 'image' ? '11' : '16';
                        const defaultTextColor =
                          block.type === 'card' ? '#14261C' :
                          block.type === 'cardsGrid' ? '#FFFFFF' :
                          block.type === 'image' ? '#777777' : '#333333';

                        return (
                          <div className={`grid ${hasTitle ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'} gap-2`}>
                            {hasTitle && (
                              <div className="bg-brand-bg/70 border border-white/10 rounded-lg px-2 py-1.5 space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">
                                    {block.type === 'quote' ? 'Autor' : 'Título'}
                                  </span>
                                  {(block.titleColor || block.titleFontSize) && (
                                    <button
                                      type="button"
                                      onClick={() => updateBlock(block.id, { titleColor: undefined, titleFontSize: undefined })}
                                      className="text-[10px] text-gray-400 hover:text-white underline"
                                    >
                                      Padrão
                                    </button>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    min="10"
                                    max="56"
                                    value={block.titleFontSize || defaultTitleSize}
                                    onChange={e => updateBlock(block.id, { titleFontSize: e.target.value })}
                                    className="w-12 bg-black/30 border border-white/10 py-1 rounded text-xs text-center tabular-nums"
                                    title="Tamanho da letra do título (px)"
                                  />
                                  <span className="text-[10px] text-gray-500">px</span>
                                  <input
                                    type="color"
                                    title="Cor do título"
                                    value={block.titleColor || defaultTitleColor}
                                    onChange={e => updateBlock(block.id, { titleColor: e.target.value })}
                                    className="w-6 h-6 bg-transparent border-0 cursor-pointer ml-auto"
                                  />
                                </div>
                              </div>
                            )}

                            <div className="bg-brand-bg/70 border border-white/10 rounded-lg px-2 py-1.5 space-y-1">
                              <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide block">
                                {block.type === 'button' ? 'Texto do Botão' : block.type === 'image' ? 'Legenda' : 'Texto'}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min="10"
                                  max="48"
                                  value={block.fontSize || defaultTextSize}
                                  onChange={e => updateBlock(block.id, { fontSize: e.target.value })}
                                  className="w-12 bg-black/30 border border-white/10 py-1 rounded text-xs text-center tabular-nums"
                                  title="Tamanho da letra do texto (px)"
                                />
                                <span className="text-[10px] text-gray-500">px</span>
                                {block.type !== 'button' && (
                                  <input
                                    type="color"
                                    title="Cor do texto"
                                    value={block.fontColor || defaultTextColor}
                                    onChange={e => updateBlock(block.id, { fontColor: e.target.value })}
                                    className="w-6 h-6 bg-transparent border-0 cursor-pointer ml-auto"
                                  />
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex bg-brand-bg p-0.5 rounded-lg border border-white/10">
                          {(['left', 'center', 'right'] as const).map(align => (
                            <button
                              key={align}
                              onClick={() => updateBlock(block.id, { textAlign: align })}
                              className={`px-2 py-0.5 rounded text-[11px] font-bold ${block.textAlign === align ? 'bg-brand-blue text-black' : 'text-gray-400'}`}
                            >
                              {align === 'left' ? 'E' : align === 'center' ? 'C' : 'D'}
                            </button>
                          ))}
                        </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-gray-400">
                        <span>Topo</span>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={block.paddingTop ?? 20}
                          onChange={e => updateBlock(block.id, { paddingTop: parseInt(e.target.value) || 0 })}
                          className="w-11 bg-brand-bg border border-white/10 py-1 rounded text-xs text-center tabular-nums text-white"
                        />
                        <span>Base</span>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={block.paddingBottom ?? 20}
                          onChange={e => updateBlock(block.id, { paddingBottom: parseInt(e.target.value) || 0 })}
                          className="w-11 bg-brand-bg border border-white/10 py-1 rounded text-xs text-center tabular-nums text-white"
                        />
                      </div>
                      </div>
                    </div>

                    {/* Barra rápida para mover ou excluir o bloco atual */}
                    <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-2" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => moveBlock(block.id, 'up')}
                          disabled={idx === 0}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/5 hover:bg-white/15 text-gray-200 disabled:opacity-30 transition-colors"
                        >
                          ↑ Subir
                        </button>
                        <button
                          type="button"
                          onClick={() => moveBlock(block.id, 'down')}
                          disabled={idx === state.blocks.length - 1}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/5 hover:bg-white/15 text-gray-200 disabled:opacity-30 transition-colors"
                        >
                          ↓ Descer
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateBlock(block)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/5 hover:bg-white/15 text-gray-200 transition-colors"
                        >
                          Duplicar
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeBlock(block.id)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/25 transition-colors"
                      >
                        Excluir bloco
                      </button>
                    </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Paleta de novos blocos */}
            <div className="pt-3 border-t border-white/10 space-y-2">
              <span className="text-xs font-semibold text-gray-400 block">Adicionar Bloco</span>
              <div className="grid grid-cols-2 gap-2">
                {(['text', 'image', 'card', 'cardsGrid', 'imageText', 'button', 'list', 'quote'] as BlockType[]).map(type => (
                  <button
                    key={type}
                    onClick={() => addBlock(type)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                      type === 'card' || type === 'cardsGrid'
                        ? 'bg-brand-green/10 border-brand-green/30 text-brand-green hover:bg-brand-green/20'
                        : 'bg-white/5 border-white/10 text-white hover:bg-white/10'
                    }`}
                  >
                    + {blockLabel(type)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Aba Cliente & Marca */
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="flex justify-between items-center gap-2">
              <h2 className="text-sm font-bold text-white tabular-nums">Pastas de Clientes ({state.brands.length})</h2>
              <button
                type="button"
                onClick={() => {
                  setIsAddingClient(v => !v);
                  setNewClientName('');
                }}
                className="text-xs bg-brand-green text-black px-3 py-1.5 rounded-lg font-bold hover:bg-white transition-colors whitespace-nowrap"
              >
                {isAddingClient ? 'Fechar' : '+ Novo Cliente'}
              </button>
            </div>

            {isAddingClient && (
              <form onSubmit={handleConfirmAddBrand} className="p-3 rounded-xl bg-brand-bg border border-brand-green/40 space-y-2.5">
                <label className="text-[11px] font-semibold text-brand-green block">
                  Nome do Novo Cliente (seus clientes atuais serão mantidos)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    autoFocus
                    required
                    value={newClientName}
                    onChange={e => setNewClientName(e.target.value)}
                    placeholder="Ex: Loja Tropical"
                    className="flex-1 min-w-0 bg-[#0D2330] border border-white/15 px-3 py-2 rounded-lg text-xs text-white outline-none focus:border-brand-green"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-lg bg-brand-green text-black text-xs font-extrabold hover:bg-white transition-colors whitespace-nowrap"
                  >
                    Criar
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-wrap gap-2">
              {state.brands.map(brand => {
                const isActive = state.activeBrandId === brand.id;
                const displayName = brand.name.trim() || 'Cliente sem nome';
                return (
                  <div
                    key={brand.id}
                    className={`flex items-center rounded-xl border transition-colors ${
                      isActive
                        ? 'bg-brand-blue border-brand-blue text-black'
                        : 'bg-brand-bg border-white/10 text-white hover:border-white/25'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectBrand(brand)}
                      className="pl-3 pr-2 py-2 text-xs font-bold whitespace-nowrap"
                      title={`Selecionar ${displayName}`}
                    >
                      {displayName}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectBrand(brand);
                        setTimeout(() => {
                          brandNameInputRef.current?.focus();
                          brandNameInputRef.current?.select();
                        }, 40);
                      }}
                      className={`p-1.5 rounded-lg transition-colors ${
                        isActive ? 'hover:bg-black/10 text-black/80' : 'hover:bg-white/10 text-gray-400 hover:text-white'
                      }`}
                      title={`Editar ${displayName}`}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                    </button>
                    {onDeleteBrand && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteBrandId(brand.id)}
                        className={`pr-2.5 pl-1 py-1.5 rounded-r-xl transition-colors ${
                          isActive ? 'hover:bg-black/10 text-black/75' : 'hover:bg-red-500/15 text-gray-400 hover:text-red-400'
                        }`}
                        title={`Excluir ${displayName}`}
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {confirmDeleteBrandId && onDeleteBrand && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-between gap-2 text-xs">
                <span className="text-red-200 font-medium truncate">
                  {state.brands.length === 1
                    ? 'Limpar e reiniciar esta pasta?'
                    : `Excluir "${state.brands.find(b => b.id === confirmDeleteBrandId)?.name.trim() || 'Cliente sem nome'}"?`}
                </span>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteBrandId(null)}
                    className="px-2.5 py-1 rounded-lg bg-white/10 text-gray-200 hover:bg-white/20"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteBrand(confirmDeleteBrandId);
                      setConfirmDeleteBrandId(null);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-red-500 text-white font-bold hover:bg-red-600"
                  >
                    Excluir
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4 p-4 bg-black/25 rounded-xl border border-white/10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-brand-green">
                Editando: {activeBrand.name.trim() || 'Cliente sem nome'}
              </span>
              {onDeleteBrand && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteBrandId(activeBrand.id)}
                  className="text-[11px] font-semibold text-red-400 hover:text-red-300 hover:underline"
                >
                  {state.brands.length === 1 ? 'Limpar Cliente' : 'Excluir Cliente'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-gray-400 block">Nome do Cliente / Marca</label>
                <input ref={brandNameInputRef} type="text" value={activeBrand.name} onChange={e => updateActiveBrand({ name: e.target.value })} placeholder="Digite o nome do cliente..." className="w-full bg-brand-bg border border-white/10 px-3 py-2 rounded-lg text-sm outline-none focus:border-brand-blue" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-gray-400 block">Slogan (Discreto)</label>
                <input type="text" value={activeBrand.slogan || ''} onChange={e => updateActiveBrand({ slogan: e.target.value })} placeholder="Ex: Sabor todos os dias" className="w-full bg-brand-bg border border-white/10 px-3 py-2 rounded-lg text-sm outline-none" />
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <label className="text-xs text-gray-400 block">Cabeçalho do E-mail</label>
              <div className="grid grid-cols-3 gap-1 bg-brand-bg p-1 rounded-xl border border-white/10">
                <button
                  type="button"
                  onClick={() => updateActiveBrand({ headerType: 'logo' })}
                  className={`py-2 px-1.5 rounded-lg text-[11px] font-bold transition-colors ${activeBrand.headerType === 'logo' ? 'bg-brand-blue text-black' : 'text-gray-400 hover:text-white'}`}
                >
                  Logo Topo
                </button>
                <button
                  type="button"
                  onClick={() => updateActiveBrand({ headerType: 'banner' })}
                  className={`py-2 px-1.5 rounded-lg text-[11px] font-bold transition-colors ${activeBrand.headerType === 'banner' ? 'bg-brand-blue text-black' : 'text-gray-400 hover:text-white'}`}
                >
                  Banner Imagem
                </button>
                <button
                  type="button"
                  onClick={() => updateActiveBrand({ headerType: 'bannerGif' })}
                  className={`py-2 px-1.5 rounded-lg text-[11px] font-bold transition-colors ${activeBrand.headerType === 'bannerGif' ? 'bg-brand-blue text-black' : 'text-gray-400 hover:text-white'}`}
                >
                  Banner GIF
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[11px] text-gray-300 font-semibold">
                  {activeBrand.headerType === 'logo'
                    ? 'Arquivo ou Link do Logo'
                    : activeBrand.headerType === 'bannerGif'
                    ? 'Arquivo ou Link do Banner GIF Animado'
                    : 'Arquivo ou Link do Banner Completo'}
                </span>
                <div className="flex bg-brand-bg p-0.5 rounded-lg border border-white/10">
                  <button type="button" onClick={() => setHeaderMediaMode('upload')} className={`px-2 py-0.5 rounded text-[11px] ${headerMediaMode === 'upload' ? 'bg-white/15 text-white' : 'text-gray-400'}`}>Upload</button>
                  <button type="button" onClick={() => setHeaderMediaMode('url')} className={`px-2 py-0.5 rounded text-[11px] ${headerMediaMode === 'url' ? 'bg-brand-blue/25 text-brand-blue' : 'text-gray-400'}`}>URL</button>
                </div>
              </div>

              <p className="text-[11px] text-gray-400 bg-white/[0.03] px-2.5 py-1.5 rounded-lg border border-white/5">
                {activeBrand.headerType === 'logo'
                  ? 'Logo ideal: PNG transparente até 400×200px · máx. 650KB (nuvem) / 2,5MB (local).'
                  : activeBrand.headerType === 'bannerGif'
                  ? 'Banner GIF ideal: 600px de largura (ex: 600×240px) · até 650KB na nuvem (GIFs maiores use URL).'
                  : 'Banner ideal: 600px de largura (ex: 600×220px a 600×350px) · até 650KB (nuvem) / 2,5MB (local).'}
              </p>

              {headerMediaMode === 'upload' ? (
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept={activeBrand.headerType === 'bannerGif' ? 'image/gif,image/webp,image/png' : 'image/gif,image/png,image/jpeg,image/webp'}
                    onChange={e =>
                      handleMediaUpload(e, dataUrl =>
                        updateActiveBrand(
                          activeBrand.headerType === 'logo'
                            ? { logoUrl: dataUrl }
                            : activeBrand.headerType === 'bannerGif'
                            ? { bannerGifUrl: dataUrl }
                            : { bannerUrl: dataUrl }
                        )
                      )
                    }
                    className="block w-full text-xs text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-brand-green file:text-black file:font-bold"
                  />
                  {((activeBrand.headerType === 'logo' && activeBrand.logoUrl) ||
                    (activeBrand.headerType === 'banner' && activeBrand.bannerUrl) ||
                    (activeBrand.headerType === 'bannerGif' && activeBrand.bannerGifUrl)) && (
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveBrand(
                          activeBrand.headerType === 'logo'
                            ? { logoUrl: '' }
                            : activeBrand.headerType === 'bannerGif'
                            ? { bannerGifUrl: '' }
                            : { bannerUrl: '' }
                        )
                      }
                      className="text-[11px] text-red-400 px-2 py-1 rounded hover:bg-red-500/10 whitespace-nowrap"
                    >
                      Remover
                    </button>
                  )}
                </div>
              ) : (
                <input
                  type="url"
                  value={
                    activeBrand.headerType === 'logo'
                      ? activeBrand.logoUrl || ''
                      : activeBrand.headerType === 'bannerGif'
                      ? activeBrand.bannerGifUrl || ''
                      : activeBrand.bannerUrl || ''
                  }
                  onChange={e =>
                    updateActiveBrand(
                      activeBrand.headerType === 'logo'
                        ? { logoUrl: e.target.value }
                        : activeBrand.headerType === 'bannerGif'
                        ? { bannerGifUrl: e.target.value }
                        : { bannerUrl: e.target.value }
                    )
                  }
                  placeholder={activeBrand.headerType === 'bannerGif' ? 'https://.../banner.gif' : 'https://...'}
                  className="w-full bg-brand-bg border border-white/10 px-3 py-2 rounded-lg text-xs outline-none"
                />
              )}

              {(activeBrand.headerType === 'banner' || activeBrand.headerType === 'bannerGif') && (
                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-brand-bg/70 border border-white/10 text-xs text-gray-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeBrand.bannerRounded !== false}
                    onChange={e => updateActiveBrand({ bannerRounded: e.target.checked })}
                    className="accent-brand-green"
                  />
                  Cantos arredondados no banner (estilo bloco)
                </label>
              )}

              {activeBrand.headerType === 'logo' && (
                <div className="p-2.5 rounded-xl bg-brand-bg/70 border border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-gray-300 font-semibold">Tamanho do Logo no Topo</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-brand-green font-bold tabular-nums">{activeBrand.logoWidth || 160}px</span>
                      {(activeBrand.logoWidth || 160) !== 160 && (
                        <button
                          type="button"
                          onClick={() => updateActiveBrand({ logoWidth: 160 })}
                          className="text-[10px] text-gray-400 hover:text-white underline"
                        >
                          Padrão
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={420}
                    step={5}
                    value={activeBrand.logoWidth || 160}
                    onChange={e => updateActiveBrand({ logoWidth: parseInt(e.target.value) || 160 })}
                    className="w-full accent-brand-green cursor-pointer"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-gray-400 block">Cor Primária</label>
                <div className="flex gap-2 items-center bg-brand-bg px-2 py-1.5 rounded-lg border border-white/10">
                  <input type="color" value={activeBrand.primaryColor} onChange={e => updateActiveBrand({ primaryColor: e.target.value })} className="w-7 h-7 bg-transparent cursor-pointer border-none flex-shrink-0" />
                  <input type="text" value={activeBrand.primaryColor} onChange={e => updateActiveBrand({ primaryColor: e.target.value })} className="w-full min-w-0 bg-transparent text-xs outline-none font-mono uppercase" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-gray-400 block">Cor Secundária</label>
                <div className="flex gap-2 items-center bg-brand-bg px-2 py-1.5 rounded-lg border border-white/10">
                  <input type="color" value={activeBrand.secondaryColor} onChange={e => updateActiveBrand({ secondaryColor: e.target.value })} className="w-7 h-7 bg-transparent cursor-pointer border-none flex-shrink-0" />
                  <input type="text" value={activeBrand.secondaryColor} onChange={e => updateActiveBrand({ secondaryColor: e.target.value })} className="w-full min-w-0 bg-transparent text-xs outline-none font-mono uppercase" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-gray-400 block">Fonte Principal</label>
                <select
                  value={activeBrand.fontFamily}
                  onChange={e => updateActiveBrand({ fontFamily: e.target.value })}
                  className="w-full bg-brand-bg border border-white/10 px-3 py-2 rounded-lg text-xs outline-none"
                >
                  {PRESET_FONTS.map(f => <option key={f.value} value={f.value}>{f.name}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-gray-400 block">Fonte Customizada</label>
                <input
                  type="text"
                  value={activeBrand.customFont}
                  onChange={e => updateActiveBrand({ customFont: e.target.value })}
                  placeholder="Ex: 'Poppins', sans-serif"
                  className="w-full bg-brand-bg border border-white/10 px-3 py-2 rounded-lg text-xs outline-none"
                />
              </div>
            </div>
          </div>

          {/* Redes Sociais vinculadas ao cliente */}
          <div className="space-y-3 p-3.5 sm:p-4 bg-black/25 rounded-xl border border-white/10">
            <h3 className="text-xs font-bold text-brand-blue">Redes Sociais do Cliente</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-gray-400">Instagram</label>
                <input type="text" value={state.social.instagram} onChange={e => updateBrandSocial('instagram', e.target.value)} placeholder="Link ou @user" className="w-full bg-brand-bg border border-white/10 px-2.5 py-2 rounded-lg text-xs outline-none focus:border-brand-blue" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-gray-400">Facebook</label>
                <input type="text" value={state.social.facebook} onChange={e => updateBrandSocial('facebook', e.target.value)} placeholder="Link da página" className="w-full bg-brand-bg border border-white/10 px-2.5 py-2 rounded-lg text-xs outline-none focus:border-brand-blue" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-gray-400">TikTok</label>
                <input type="text" value={state.social.tiktok} onChange={e => updateBrandSocial('tiktok', e.target.value)} placeholder="Link do perfil" className="w-full bg-brand-bg border border-white/10 px-2.5 py-2 rounded-lg text-xs outline-none focus:border-brand-blue" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-gray-400">WhatsApp</label>
                <input type="text" value={state.social.whatsapp || ''} onChange={e => updateBrandSocial('whatsapp', e.target.value)} placeholder="5511999999999 ou wa.me/..." className="w-full bg-brand-bg border border-white/10 px-2.5 py-2 rounded-lg text-xs outline-none focus:border-brand-blue" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-gray-400">YouTube</label>
                <input type="text" value={state.social.youtube || ''} onChange={e => updateBrandSocial('youtube', e.target.value)} placeholder="Link do canal" className="w-full bg-brand-bg border border-white/10 px-2.5 py-2 rounded-lg text-xs outline-none focus:border-brand-blue" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-gray-400">LinkedIn</label>
                <input type="text" value={state.social.linkedin || ''} onChange={e => updateBrandSocial('linkedin', e.target.value)} placeholder="Link do perfil/empresa" className="w-full bg-brand-bg border border-white/10 px-2.5 py-2 rounded-lg text-xs outline-none focus:border-brand-blue" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-gray-400">Spotify</label>
                <input type="text" value={state.social.spotify || ''} onChange={e => updateBrandSocial('spotify', e.target.value)} placeholder="Link do perfil/podcast" className="w-full bg-brand-bg border border-white/10 px-2.5 py-2 rounded-lg text-xs outline-none focus:border-brand-blue" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-gray-400">Website</label>
                <input type="text" value={state.social.website} onChange={e => updateBrandSocial('website', e.target.value)} placeholder="www.exemplo.com" className="w-full bg-brand-bg border border-white/10 px-2.5 py-2 rounded-lg text-xs outline-none focus:border-brand-blue" />
              </div>
            </div>
          </div>

          {onSaveBrand && (
            <button
              type="button"
              onClick={onSaveBrand}
              className="w-full py-3 px-4 rounded-xl bg-brand-green text-black font-extrabold text-sm hover:bg-white transition-colors shadow-lg shadow-brand-green/10"
            >
              Salvar Dados do Cliente
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default Editor;
