
import { AppState, EmailBlock, BlockType, BrandSettings } from '../types';
import { generateEmailContent, generateEmailImage } from '../services/geminiService';
import React, { useState } from 'react';

interface EditorProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onBlockFocus?: (id: string) => void;
}

const Editor: React.FC<EditorProps> = ({ state, setState, onBlockFocus }) => {
  const [themeInput, setThemeInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  
  const [activeImageTabs, setActiveImageTabs] = useState<Record<string, 'upload' | 'ai'>>({});
  const [imagePrompts, setImagePrompts] = useState<Record<string, string>>({});
  const [generatingImageIds, setGeneratingImageIds] = useState<Set<string>>(new Set());
  const [isGeneratingBanner, setIsGeneratingBanner] = useState(false);
  const [bannerAiPrompt, setBannerAiPrompt] = useState('');

  const activeBrand = state.brands.find(b => b.id === state.activeBrandId) || state.brands[0];

  const PRESET_FONTS = [
    { name: 'Inter (Padrão)', value: 'Inter' },
    { name: 'Arial', value: 'Arial' },
    { name: 'Roboto', value: 'Roboto' },
    { name: 'Open Sans', value: 'Open Sans' },
    { name: 'Montserrat', value: 'Montserrat' },
    { name: 'Playfair Display', value: 'Playfair Display' },
    { name: 'Georgia', value: 'Georgia' }
  ];

  const updateActiveBrand = (updates: Partial<BrandSettings>) => {
    setState(prev => ({
      ...prev,
      brands: prev.brands.map(b => b.id === prev.activeBrandId ? { ...b, ...updates } : b)
    }));
  };

  const handleAddNewBrand = () => {
    const newBrand: BrandSettings = {
      id: Math.random().toString(36).substr(2, 9),
      name: `Nova Marca ${state.brands.length + 1}`,
      slogan: '',
      logoUrl: '',
      headerType: 'logo',
      bannerUrl: '',
      primaryColor: '#00E6A8',
      secondaryColor: '#00CFFF',
      fontFamily: 'Inter',
      customFont: '',
    };
    setState(prev => ({
      ...prev,
      brands: [...prev.brands, newBrand],
      activeBrandId: newBrand.id
    }));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, callback: (base64: string) => void) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        alert("A imagem selecionada é muito pesada (máximo 2MB).");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        callback(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAiBannerGenerate = async () => {
    if (!bannerAiPrompt) return;
    setIsGeneratingBanner(true);
    try {
      const imageUrl = await generateEmailImage(bannerAiPrompt, '16:9');
      updateActiveBrand({ bannerUrl: imageUrl });
      setBannerAiPrompt('');
    } catch (error: any) {
      alert("Erro ao gerar banner.");
    } finally {
      setIsGeneratingBanner(false);
    }
  };

  const addBlock = (type: BlockType) => {
    const newBlock: EmailBlock = {
      id: Math.random().toString(36).substr(2, 9),
      type,
      title: type === 'text' ? 'Novo Título' : type === 'list' ? 'Lista de Destaques' : type === 'quote' ? 'Autor' : type === 'imageText' ? 'Título' : '',
      content: type === 'quote' ? 'Sua frase aqui...' : 'Escreva seu conteúdo aqui...',
      buttonText: type === 'button' ? 'Clique Aqui' : '',
      url: '', 
      altText: '',
      caption: '',
      fontSize: '16',
      fontColor: '#333333',
      textAlign: type === 'button' || type === 'quote' ? 'center' : 'left',
      paddingTop: 20,
      paddingBottom: 20,
      items: type === 'list' ? ['Item 1', 'Item 2'] : [],
      imagePosition: 'left',
      aspectRatio: '1:1'
    };
    setState(prev => ({ ...prev, blocks: [...prev.blocks, newBlock] }));
  };

  const removeBlock = (id: string) => {
    setState(prev => ({ ...prev, blocks: prev.blocks.filter(b => b.id !== id) }));
  };

  const moveBlock = (id: string, direction: 'up' | 'down') => {
    const index = state.blocks.findIndex(b => b.id === id);
    if (index === -1) return;
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === state.blocks.length - 1) return;
    const newBlocks = [...state.blocks];
    const neighborIndex = direction === 'up' ? index - 1 : index + 1;
    [newBlocks[index], newBlocks[neighborIndex]] = [newBlocks[neighborIndex], newBlocks[index]];
    setState(prev => ({ ...prev, blocks: newBlocks }));
  };

  const updateBlock = (id: string, updates: Partial<EmailBlock>) => {
    setState(prev => ({
      ...prev,
      blocks: prev.blocks.map(b => b.id === id ? { ...b, ...updates } : b)
    }));
  };

  const handleAiAssist = async () => {
    if (!themeInput) return;
    setIsGenerating(true);
    try {
      const gen = await generateEmailContent(themeInput, activeBrand.name);
      const aiBlock: EmailBlock = {
        id: Math.random().toString(36).substr(2, 9),
        type: 'text',
        title: gen.headline,
        content: gen.bodyText,
        fontSize: '16',
        fontColor: '#333333',
        textAlign: 'left',
        paddingTop: 20,
        paddingBottom: 20
      };
      setState(prev => ({ 
        ...prev, 
        subject: gen.subject,
        blocks: [...prev.blocks, aiBlock] 
      }));
      setThemeInput('');
    } catch (error: any) {
      alert("Erro ao gerar conteúdo.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAiImageGenerate = async (id: string, prompt: string, ratio: '1:1' | '16:9' | '4:3' = '1:1') => {
    if (!prompt) return;
    setGeneratingImageIds(prev => new Set(prev).add(id));
    try {
      const imageUrl = await generateEmailImage(prompt, ratio);
      updateBlock(id, { url: imageUrl });
    } catch (error: any) {
      alert("Erro ao gerar imagem.");
    } finally {
      setGeneratingImageIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  return (
    <div className="space-y-8 bg-white/5 p-6 rounded-2xl border border-white/10 backdrop-blur-sm">
      
      {/* Assunto */}
      <section className="space-y-2">
        <label className="text-[10px] text-gray-400 uppercase font-black block tracking-[0.2em]">Assunto do E-mail</label>
        <input 
          type="text" 
          value={state.subject} 
          onChange={e => setState(p => ({...p, subject: e.target.value}))} 
          className="w-full bg-brand-bg border border-white/10 p-3 rounded-xl text-sm outline-none focus:border-brand-green transition-all"
        />
      </section>

      {/* Design Global do Template */}
      <section className="space-y-4 p-5 bg-white/5 rounded-xl border border-brand-green/20">
        <h2 className="text-sm font-black uppercase tracking-[0.2em] text-brand-green flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l-3-3Z"/></svg>
          Design do Template
        </h2>
        <div className="space-y-2">
          <label className="text-[10px] text-gray-400 uppercase font-bold block">Cor do Fundo Completo</label>
          <div className="flex gap-2 items-center bg-black/20 p-2 rounded-xl border border-white/5">
            <input 
              type="color" 
              value={state.templateBgColor} 
              onChange={e => setState(prev => ({ ...prev, templateBgColor: e.target.value }))} 
              className="w-10 h-10 rounded-lg bg-transparent cursor-pointer border-none p-0 overflow-hidden"
            />
            <input 
              type="text" 
              value={state.templateBgColor} 
              onChange={e => setState(prev => ({ ...prev, templateBgColor: e.target.value }))} 
              className="flex-1 bg-transparent border-none p-2 rounded text-xs outline-none font-mono uppercase text-white"
              placeholder="#FFFFFF"
            />
          </div>
        </div>
      </section>

      {/* Marcas */}
      <section className="space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <span className="w-2 h-6 bg-brand-green rounded-full" /> Marcas
          </h2>
          <button onClick={handleAddNewBrand} className="text-[10px] bg-brand-green text-black px-3 py-1 rounded-full font-black uppercase hover:bg-white transition-all">+ Nova</button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar">
          {state.brands.map(brand => (
            <button key={brand.id} onClick={() => setState(prev => ({ ...prev, activeBrandId: brand.id }))} className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border whitespace-nowrap flex-shrink-0 ${state.activeBrandId === brand.id ? 'bg-brand-blue border-brand-blue text-black' : 'bg-white/5 border-white/10 text-white'}`}>{brand.name}</button>
          ))}
        </div>
        
        <div className="space-y-4 p-5 bg-white/5 rounded-xl border border-white/10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] text-gray-400 uppercase font-bold block">Nome da Marca</label>
              <input type="text" value={activeBrand.name} onChange={e => updateActiveBrand({ name: e.target.value })} className="w-full bg-brand-bg border border-white/10 p-2 rounded text-sm outline-none"/>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] text-gray-400 uppercase font-bold block">Slogan (Discreto)</label>
              <input type="text" value={activeBrand.slogan} onChange={e => updateActiveBrand({ slogan: e.target.value })} placeholder="Ex: Tecnologia que conecta" className="w-full bg-brand-bg border border-white/10 p-2 rounded text-sm outline-none"/>
            </div>
          </div>

          <div className="space-y-3 pt-2">
             <label className="text-[10px] text-gray-400 uppercase font-black block tracking-widest text-center">Tipo de Cabeçalho</label>
             <div className="flex gap-2 bg-black/20 p-1 rounded-2xl">
                <button 
                  onClick={() => updateActiveBrand({ headerType: 'logo' })}
                  className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase transition-all ${activeBrand.headerType === 'logo' ? 'bg-brand-blue text-black' : 'text-gray-500 hover:text-white'}`}
                >
                  Ícone Logo
                </button>
                <button 
                  onClick={() => updateActiveBrand({ headerType: 'banner' })}
                  className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase transition-all ${activeBrand.headerType === 'banner' ? 'bg-brand-blue text-black' : 'text-gray-500 hover:text-white'}`}
                >
                  Banner 16:9
                </button>
             </div>
          </div>

          {activeBrand.headerType === 'logo' ? (
            <div className="space-y-2">
              <label className="text-[10px] text-gray-400 uppercase font-bold">Logo (Imagem)</label>
              <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, (base64) => updateActiveBrand({ logoUrl: base64 }))} className="block w-full text-[10px] text-gray-400 file:mr-4 file:py-1 file:px-3 file:rounded-full file:border-0 file:bg-brand-green file:text-black file:font-black"/>
            </div>
          ) : (
            <div className="space-y-4 bg-black/20 p-3 rounded-2xl border border-white/5">
              <div className="space-y-2">
                <label className="text-[10px] text-gray-400 uppercase font-bold">Banner Superior (Upload)</label>
                <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, (base64) => updateActiveBrand({ bannerUrl: base64 }))} className="block w-full text-[10px] text-gray-400 file:mr-4 file:py-1 file:px-3 file:rounded-full file:border-0 file:bg-brand-blue file:text-black file:font-black"/>
              </div>
              <div className="pt-2 border-t border-white/5 space-y-2">
                <label className="text-[9px] text-brand-blue uppercase font-black">Gerar Banner com IA</label>
                <div className="flex gap-2">
                  <input 
                    className="flex-1 bg-black/40 border border-brand-blue/30 p-2 rounded-lg text-[10px] outline-none focus:border-brand-blue" 
                    placeholder="Descreva o banner..." 
                    value={bannerAiPrompt} 
                    onChange={e => setBannerAiPrompt(e.target.value)}
                  />
                  <button 
                    onClick={handleAiBannerGenerate}
                    disabled={isGeneratingBanner || !bannerAiPrompt}
                    className="bg-brand-blue text-black px-3 rounded-lg text-[9px] font-black uppercase disabled:opacity-50"
                  >
                    {isGeneratingBanner ? '...' : 'OK'}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] text-gray-400 uppercase font-bold block">Cor Primária</label>
              <div className="flex gap-2 items-center">
                <input type="color" value={activeBrand.primaryColor} onChange={e => updateActiveBrand({ primaryColor: e.target.value })} className="w-10 h-10 rounded bg-transparent cursor-pointer border-none"/>
                <input type="text" value={activeBrand.primaryColor} onChange={e => updateActiveBrand({ primaryColor: e.target.value })} className="flex-1 bg-brand-bg border border-white/10 p-2 rounded text-xs outline-none font-mono uppercase"/>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] text-gray-400 uppercase font-bold block">Cor Secundária</label>
              <div className="flex gap-2 items-center">
                <input type="color" value={activeBrand.secondaryColor} onChange={e => updateActiveBrand({ secondaryColor: e.target.value })} className="w-10 h-10 rounded bg-transparent cursor-pointer border-none"/>
                <input type="text" value={activeBrand.secondaryColor} onChange={e => updateActiveBrand({ secondaryColor: e.target.value })} className="flex-1 bg-brand-bg border border-white/10 p-2 rounded text-xs outline-none font-mono uppercase"/>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] text-gray-400 uppercase font-bold block">Estilo de Fonte</label>
              <select 
                value={activeBrand.fontFamily} 
                onChange={e => updateActiveBrand({ fontFamily: e.target.value })}
                className="w-full bg-brand-bg border border-white/10 p-2 rounded text-sm outline-none"
              >
                {PRESET_FONTS.map(f => <option key={f.value} value={f.value}>{f.name}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] text-gray-400 uppercase font-bold block">Fonte Personalizada</label>
              <input 
                type="text" 
                value={activeBrand.customFont} 
                onChange={e => updateActiveBrand({ customFont: e.target.value })} 
                placeholder="Ex: 'Poppins', sans-serif" 
                className="w-full bg-brand-bg border border-white/10 p-2 rounded text-sm outline-none"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Redes Sociais */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <span className="w-2 h-6 bg-brand-blue rounded-full" /> Redes Sociais
        </h2>
        <div className="grid grid-cols-2 gap-4 p-5 bg-white/5 rounded-xl border border-white/10">
          <div className="space-y-1">
            <label className="text-[10px] text-gray-400 uppercase font-black">Instagram</label>
            <input type="text" value={state.social.instagram} onChange={e => setState(p => ({...p, social: {...p.social, instagram: e.target.value}}))} placeholder="Link ou @user" className="w-full bg-brand-bg border border-white/10 p-2 rounded text-xs outline-none"/>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] text-gray-400 uppercase font-black">Facebook</label>
            <input type="text" value={state.social.facebook} onChange={e => setState(p => ({...p, social: {...p.social, facebook: e.target.value}}))} placeholder="Link da página" className="w-full bg-brand-bg border border-white/10 p-2 rounded text-xs outline-none"/>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] text-gray-400 uppercase font-black">TikTok</label>
            <input type="text" value={state.social.tiktok} onChange={e => setState(p => ({...p, social: {...p.social, tiktok: e.target.value}}))} placeholder="Link do perfil" className="w-full bg-brand-bg border border-white/10 p-2 rounded text-xs outline-none"/>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] text-gray-400 uppercase font-black">Website</label>
            <input type="text" value={state.social.website} onChange={e => setState(p => ({...p, social: {...p.social, website: e.target.value}}))} placeholder="www.exemplo.com" className="w-full bg-brand-bg border border-white/10 p-2 rounded text-xs outline-none"/>
          </div>
        </div>
      </section>

      {/* Assistente IA */}
      <section className="bg-brand-green/10 p-6 rounded-[32px] border border-brand-green/30 space-y-6">
        <div className="flex items-center gap-2">
          <span className="text-lg">✨</span>
          <h3 className="text-xs font-black text-brand-green uppercase tracking-[0.2em]">Assistente de IA</h3>
        </div>
        
        <div className="flex gap-2">
          <input 
            type="text" 
            placeholder="Ex: Promoção de Verão 50% OFF..." 
            value={themeInput} 
            onChange={(e) => setThemeInput(e.target.value)} 
            className="flex-1 bg-black/40 border border-brand-green/30 p-4 rounded-2xl text-xs text-white outline-none focus:border-brand-green transition-all"
          />
          <button 
            onClick={handleAiAssist} 
            disabled={isGenerating || !themeInput} 
            className="bg-brand-green text-black font-black px-6 py-2 rounded-2xl text-xs disabled:opacity-50 hover:bg-white transition-all active:scale-95"
          >
            {isGenerating ? '...' : 'Gerar'}
          </button>
        </div>

        <div className="pt-4 border-t border-white/5 space-y-4">
          <p className="text-[10px] font-black text-brand-green uppercase tracking-[0.15em]">Como o assistente te ajuda:</p>
          <ul className="space-y-3">
            <li className="flex items-start gap-3 text-[11px] text-gray-300 leading-relaxed">
              <span className="w-1.5 h-1.5 bg-brand-green rounded-full mt-1.5 flex-shrink-0 shadow-[0_0_8px_rgba(0,230,168,0.5)]" />
              <span><strong className="text-white font-bold">Identidade Preservada:</strong> A IA utiliza suas cores e logo.</span>
            </li>
            <li className="flex items-start gap-3 text-[11px] text-gray-300 leading-relaxed">
              <span className="w-1.5 h-1.5 bg-brand-green rounded-full mt-1.5 flex-shrink-0 shadow-[0_0_8px_rgba(0,230,168,0.5)]" />
              <span><strong className="text-white font-bold">Novos Blocos:</strong> Adiciona um bloco de texto persuasivo.</span>
            </li>
            <li className="flex items-start gap-3 text-[11px] text-gray-300 leading-relaxed">
              <span className="w-1.5 h-1.5 bg-brand-green rounded-full mt-1.5 flex-shrink-0 shadow-[0_0_8px_rgba(0,230,168,0.5)]" />
              <span><strong className="text-white font-bold">Assunto Otimizado:</strong> Atualiza o campo de assunto.</span>
            </li>
          </ul>
        </div>
      </section>

      {/* Estrutura */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold flex items-center gap-2"><span className="w-2 h-6 bg-brand-blue rounded-full" /> Estrutura</h2>
        <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
          {state.blocks.map((block, idx) => (
            <div 
              key={block.id} 
              onClick={() => onBlockFocus?.(block.id)}
              className="p-4 bg-white/5 border border-white/10 rounded-xl relative group space-y-4 cursor-pointer hover:bg-white/[0.08] transition-all"
            >
              <button onClick={(e) => { e.stopPropagation(); removeBlock(block.id); }} className="absolute -top-2 -right-2 bg-red-500 text-white w-6 h-6 rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-xs shadow-lg z-10">×</button>
              <div className="flex justify-between items-center">
                <span className="text-[9px] text-brand-blue font-black uppercase tracking-widest">Bloco {idx + 1}: {block.type}</span>
                <div className="flex gap-1">
                  <button onClick={(e) => { e.stopPropagation(); moveBlock(block.id, 'up'); }} className="p-1 hover:bg-white/10 rounded" title="Mover para cima"><svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m18 15-6-6-6 6"/></svg></button>
                  <button onClick={(e) => { e.stopPropagation(); moveBlock(block.id, 'down'); }} className="p-1 hover:bg-white/10 rounded" title="Mover para baixo"><svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>
                </div>
              </div>

              {(block.type === 'text' || block.type === 'imageText' || block.type === 'quote' || block.type === 'list') && (
                <div className="space-y-3" onClick={(e) => e.stopPropagation()}>
                  <input className="w-full bg-transparent border-b border-white/10 p-1 text-xs font-bold outline-none" value={block.title} onChange={e => updateBlock(block.id, { title: e.target.value })} placeholder="Título"/>
                  {block.type !== 'list' && (
                    <textarea className="w-full bg-black/20 text-xs outline-none p-2 rounded-lg resize-none" rows={3} value={block.content} onChange={e => updateBlock(block.id, { content: e.target.value })} placeholder="Texto..."/>
                  )}
                  {block.type === 'list' && (
                    <div className="space-y-2">
                       {(block.items || []).map((item, i) => (
                         <div key={i} className="flex gap-2">
                            <input className="flex-1 bg-black/20 text-[10px] p-1.5 rounded outline-none" value={item} onChange={e => {
                               const newItems = [...(block.items || [])];
                               newItems[i] = e.target.value;
                               updateBlock(block.id, { items: newItems });
                            }} />
                            <button onClick={() => updateBlock(block.id, { items: (block.items || []).filter((_, j) => j !== i) })} className="text-red-500 px-1 text-xs">×</button>
                         </div>
                       ))}
                       <button onClick={() => updateBlock(block.id, { items: [...(block.items || []), 'Novo Item'] })} className="text-[9px] font-black uppercase text-brand-green">+ Adicionar Item</button>
                    </div>
                  )}
                </div>
              )}

              {(block.type === 'image' || block.type === 'imageText') && (
                <div className="space-y-4" onClick={(e) => e.stopPropagation()}>
                  <div className="flex bg-black/20 p-1 rounded-xl">
                    <button onClick={() => setActiveImageTabs(p => ({ ...p, [block.id]: 'upload' }))} className={`flex-1 py-1 rounded-lg text-[9px] font-black uppercase ${(!activeImageTabs[block.id] || activeImageTabs[block.id] === 'upload') ? 'bg-white/10' : 'text-gray-500'}`}>📁 Upload</button>
                    <button onClick={() => setActiveImageTabs(p => ({ ...p, [block.id]: 'ai' }))} className={`flex-1 py-1 rounded-lg text-[9px] font-black uppercase ${activeImageTabs[block.id] === 'ai' ? 'bg-brand-green/20 text-brand-green' : 'text-gray-500'}`}>✨ IA</button>
                  </div>
                  
                  {(!activeImageTabs[block.id] || activeImageTabs[block.id] === 'upload') ? (
                    <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, (base64) => updateBlock(block.id, { url: base64 }))} className="block w-full text-[9px] text-gray-400 file:mr-2 file:py-1 file:px-2 file:rounded-full file:bg-white/10 file:text-white file:border-0"/>
                  ) : (
                    <div className="flex gap-2">
                      <input className="flex-1 bg-black/40 border border-brand-green/20 p-2 rounded-lg text-[10px]" placeholder="Descreva a imagem..." value={imagePrompts[block.id] || ''} onChange={(e) => setImagePrompts(p => ({ ...p, [block.id]: e.target.value }))}/>
                      <button onClick={() => handleAiImageGenerate(block.id, imagePrompts[block.id], block.aspectRatio)} disabled={generatingImageIds.has(block.id)} className="bg-brand-green text-black px-3 py-1 rounded-lg text-[9px] font-black">{generatingImageIds.has(block.id) ? '...' : 'OK'}</button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-black/10 p-3 rounded-xl border border-white/5">
                    <div className="space-y-2">
                      <label className="text-[8px] text-gray-500 uppercase font-black tracking-widest block">Formato da Imagem</label>
                      <div className="flex gap-1">
                        {(['1:1', '16:9', '4:3'] as const).map(ratio => (
                          <button 
                            key={ratio}
                            onClick={() => updateBlock(block.id, { aspectRatio: ratio })}
                            className={`flex-1 py-1 rounded text-[9px] font-bold border transition-all ${block.aspectRatio === ratio ? 'bg-brand-green border-brand-green text-black' : 'bg-black/20 border-white/10 text-gray-400 hover:text-white'}`}
                          >
                            {ratio}
                          </button>
                        ))}
                      </div>
                    </div>

                    {block.type === 'imageText' && (
                      <div className="space-y-2">
                        <label className="text-[8px] text-gray-500 uppercase font-black tracking-widest block">Lado da Imagem</label>
                        <div className="flex gap-1">
                          {(['left', 'right'] as const).map(pos => (
                            <button 
                              key={pos}
                              onClick={() => updateBlock(block.id, { imagePosition: pos })}
                              className={`flex-1 py-1 rounded text-[9px] font-bold border transition-all ${block.imagePosition === pos ? 'bg-brand-blue border-brand-blue text-black' : 'bg-black/20 border-white/10 text-gray-400 hover:text-white'}`}
                            >
                              {pos === 'left' ? 'Esquerda' : 'Direita'}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {block.type === 'button' && (
                <div className="grid grid-cols-2 gap-2" onClick={(e) => e.stopPropagation()}>
                  <input className="bg-black/20 border border-white/10 p-2 text-[10px] rounded-lg" value={block.buttonText} onChange={e => updateBlock(block.id, { buttonText: e.target.value })} placeholder="Texto do Botão"/>
                  <input className="bg-black/20 border border-white/10 p-2 text-[10px] rounded-lg" value={block.url} onChange={e => updateBlock(block.id, { url: e.target.value })} placeholder="Link URL"/>
                </div>
              )}

              <div className="pt-4 border-t border-white/5 space-y-4" onClick={(e) => e.stopPropagation()}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <label className="text-[9px] text-gray-500 uppercase font-black tracking-widest block">Tamanho da Fonte</label>
                    <div className="flex items-center gap-2">
                      <input 
                        type="number" 
                        min="10" 
                        max="48" 
                        value={block.fontSize || '16'} 
                        onChange={e => updateBlock(block.id, { fontSize: e.target.value })}
                        className="w-12 bg-black/30 border border-white/10 p-1 rounded text-[10px] text-center"
                      />
                      <span className="text-[9px] text-gray-500">px</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] text-gray-500 uppercase font-black tracking-widest block">Alinhamento</label>
                    <div className="flex bg-black/30 p-1 rounded-lg">
                      {(['left', 'center', 'right'] as const).map(align => (
                        <button 
                          key={align}
                          onClick={() => updateBlock(block.id, { textAlign: align })}
                          className={`p-1 px-2 rounded-md transition-all ${block.textAlign === align ? 'bg-brand-blue text-black' : 'text-gray-500 hover:text-white'}`}
                        >
                          <span className="text-[9px] font-black uppercase">{align[0]}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] text-gray-500 uppercase font-black tracking-widest block">Espaçamento (Px)</label>
                    <div className="flex items-center gap-2">
                      <div className="flex flex-col items-center">
                        <span className="text-[8px] text-gray-600 mb-0.5 uppercase">Topo</span>
                        <input 
                          type="number" 
                          min="0" 
                          max="100" 
                          value={block.paddingTop ?? 20} 
                          onChange={e => updateBlock(block.id, { paddingTop: parseInt(e.target.value) || 0 })}
                          className="w-10 bg-black/30 border border-white/10 p-1 rounded text-[10px] text-center"
                        />
                      </div>
                      <div className="flex flex-col items-center">
                        <span className="text-[8px] text-gray-600 mb-0.5 uppercase">Baixo</span>
                        <input 
                          type="number" 
                          min="0" 
                          max="100" 
                          value={block.paddingBottom ?? 20} 
                          onChange={e => updateBlock(block.id, { paddingBottom: parseInt(e.target.value) || 0 })}
                          className="w-10 bg-black/30 border border-white/10 p-1 rounded text-[10px] text-center"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2 pt-4 border-t border-white/5">
          {['text', 'image', 'button', 'list', 'quote', 'imageText'].map(type => (
            <button key={type} onClick={() => addBlock(type as BlockType)} className="text-[9px] bg-white/5 hover:bg-white/10 border border-white/5 p-2 rounded-xl uppercase font-black">+ {type === 'imageText' ? 'Img+Txt' : type}</button>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Editor;
