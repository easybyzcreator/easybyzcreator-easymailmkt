
import { AppState, BrandSettings, SavedTemplate } from './types';
import { generateEmailHtml } from './utils/templateGenerator';
import Editor from './components/Editor';
import Footer from './components/Footer';
import React, { useState, useRef, useEffect } from 'react';
import { saveAppState, loadAppState } from './services/dbService';

const DEFAULT_BRAND: BrandSettings = {
  id: 'default',
  name: 'Minha Marca',
  slogan: '',
  logoUrl: 'https://i.ibb.co/H3YgGbD/patitour-2026-01-27-T100554-149.png',
  headerType: 'logo',
  bannerUrl: '',
  primaryColor: '#00E6A8',
  secondaryColor: '#00CFFF',
  fontFamily: 'Inter',
  customFont: '',
};

const INITIAL_BLOCKS = [
  { id: '1', type: 'text', title: 'Bem-vindo ao Futuro do Marketing', content: 'Crie campanhas incríveis em minutos usando nossa tecnologia de blocos e assistência por IA.', fontSize: '16', fontColor: '#333333', textAlign: 'left', paddingTop: 20, paddingBottom: 20 },
  { id: '2', type: 'button', buttonText: 'Começar Agora', url: 'https://easymailmkt.com', textAlign: 'center', paddingTop: 30, paddingBottom: 30 }
];

const App: React.FC = () => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [isLoadingDB, setIsLoadingDB] = useState(true);
  
  // Controle de acesso/login
  const [isAuthorized, setIsAuthorized] = useState(() => localStorage.getItem('easy_mailmkt_logged') === 'true');
  const [loginKey, setLoginKey] = useState('');

  const [state, setState] = useState<AppState>({
    activeBrandId: 'default',
    brands: [DEFAULT_BRAND],
    blocks: INITIAL_BLOCKS,
    social: { instagram: '', facebook: '', tiktok: '', website: '' },
    subject: 'Sua Nova Campanha está Pronta!',
    previewMode: 'light',
    templateBgColor: '#f4f4f4',
    savedTemplates: []
  });

  // Carregamento Inicial do IndexedDB
  useEffect(() => {
    const initStorage = async () => {
      const saved = await loadAppState();
      if (saved) {
        setState({
          ...saved,
          savedTemplates: saved.savedTemplates || [],
          previewMode: saved.previewMode || 'light',
          templateBgColor: saved.templateBgColor || '#f4f4f4'
        });
      }
      setIsLoadingDB(false);
    };
    initStorage();
  }, []);

  // Salvamento Automático no IndexedDB
  useEffect(() => {
    if (!isLoadingDB) {
      saveAppState(state);
    }
  }, [state, isLoadingDB]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (loginKey.trim().length > 0) {
      localStorage.setItem('easy_mailmkt_logged', 'true');
      setIsAuthorized(true);
    }
  };

  const scrollToBlock = (id: string) => {
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage({ type: 'SCROLL_TO_BLOCK', id }, '*');
    }
  };

  const copyForGmail = async () => {
    try {
      const html = generateEmailHtml(state);
      const blobHtml = new Blob([html], { type: 'text/html' });
      const blobPlain = new Blob([html.replace(/<[^>]*>?/gm, '')], { type: 'text/plain' });
      const data = [new ClipboardItem({ 'text/html': blobHtml, 'text/plain': blobPlain })];
      await navigator.clipboard.write(data);
      alert("Template copiado! Agora dê Ctrl+V no seu Gmail.");
    } catch (err) {
      alert("Houve um erro ao copiar.");
    }
  };

  const copyRawHtml = async () => {
    try {
      const html = generateEmailHtml(state);
      await navigator.clipboard.writeText(html);
      alert("Código HTML copiado com sucesso! Você já pode colar na sua ferramenta de envio.");
    } catch (err) {
      alert("Erro ao copiar o código HTML.");
    }
  };

  const handleLogout = () => {
    if (window.confirm("Deseja sair do portal?")) {
      localStorage.removeItem('easy_mailmkt_logged');
      setIsAuthorized(false);
    }
  };

  const handleNewTemplate = () => {
    if (window.confirm("Isso limpará o editor atual. Deseja começar um novo template? (Seus modelos salvos na galeria não serão apagados)")) {
      setState(prev => ({
        ...prev,
        blocks: INITIAL_BLOCKS,
        subject: 'Nova Campanha'
      }));
    }
  };

  const handleSaveTemplate = () => {
    const name = window.prompt("Como deseja chamar este modelo?");
    if (!name) return;

    const newSaved: SavedTemplate = {
      id: Math.random().toString(36).substr(2, 9),
      name: name,
      createdAt: Date.now(),
      subject: state.subject,
      blocks: [...state.blocks],
      templateBgColor: state.templateBgColor
    };

    setState(prev => ({
      ...prev,
      savedTemplates: [newSaved, ...prev.savedTemplates]
    }));

    alert("Modelo salvo com sucesso na sua galeria!");
  };

  const handleLoadTemplate = (template: SavedTemplate) => {
    if (window.confirm(`Deseja carregar o modelo "${template.name}"? Isso substituirá o que está no editor agora.`)) {
      setState(prev => ({
        ...prev,
        blocks: template.blocks,
        subject: template.subject,
        templateBgColor: template.templateBgColor
      }));
      setIsGalleryOpen(false);
    }
  };

  const handleDeleteSavedTemplate = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm("Tem certeza que deseja excluir este modelo permanentemente?")) {
      setState(prev => ({
        ...prev,
        savedTemplates: prev.savedTemplates.filter(t => t.id !== id)
      }));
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
    } catch (err) {
      console.error("Download failed", err);
      alert("Houve um erro ao processar o download. Tente copiar o código HTML.");
    }
  };

  if (isLoadingDB) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-brand-bg">
        <div className="relative">
          <img 
            src="https://i.ibb.co/H3YgGbD/patitour-2026-01-27-T100554-149.png" 
            alt="Loading" 
            className="w-20 h-20 animate-pulse opacity-50" 
          />
          <div className="absolute inset-0 border-4 border-brand-green/20 border-t-brand-green rounded-full animate-spin"></div>
        </div>
        <p className="mt-8 text-[10px] font-black uppercase tracking-[0.4em] text-gray-500 animate-pulse">Sincronizando Banco de Dados...</p>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-brand-bg relative overflow-hidden p-6">
        {/* Glow Effects */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[60%] h-[60%] bg-brand-green/10 blur-[120px] rounded-full pointer-events-none" />
        
        <div className="w-full max-w-sm z-10 flex flex-col items-center space-y-10">
          <div className="text-center space-y-4">
            <img 
              src="https://i.ibb.co/H3YgGbD/patitour-2026-01-27-T100554-149.png" 
              alt="Logo EBC" 
              className="w-24 h-24 mx-auto drop-shadow-2xl mb-2" 
            />
            <div className="space-y-1">
              <h1 className="text-5xl font-black tracking-tighter uppercase leading-none">
                EASY <span className="bg-gradient-to-r from-brand-green to-brand-blue bg-clip-text text-transparent italic">MAILMKT</span>
              </h1>
              <p className="text-gray-500 text-[10px] font-black uppercase tracking-[0.4em]">Studio Inteligente de Campanhas</p>
            </div>
          </div>

          <form 
            onSubmit={handleLogin} 
            className="w-full bg-[#0D2531]/80 border border-white/10 backdrop-blur-xl p-8 rounded-[40px] shadow-2xl space-y-8"
          >
            <div className="space-y-4">
              <label className="text-[10px] font-black uppercase tracking-widest text-brand-green flex justify-center">
                Chave de Acesso (Gemini API)
              </label>
              <input 
                type="password"
                required
                placeholder="Cole sua chave aqui..."
                value={loginKey}
                onChange={(e) => setLoginKey(e.target.value)}
                className="w-full bg-black/40 border border-brand-green/30 p-5 rounded-2xl text-xs outline-none focus:border-brand-green transition-all text-white text-center placeholder:text-gray-700"
              />
            </div>

            <button 
              type="submit" 
              className="w-full bg-brand-green text-black font-black uppercase py-5 rounded-2xl shadow-xl shadow-brand-green/20 hover:scale-[1.02] active:scale-95 transition-all text-xs tracking-widest"
            >
              Entrar no Portal
            </button>
          </form>

          <div className="space-y-8 text-center px-4">
            <p className="text-[11px] text-gray-500 font-medium leading-relaxed max-w-[280px] mx-auto">
              O acesso exige a chave de API para desbloquear a <span className="text-brand-green font-bold uppercase">Inteligência Artificial</span>, garantindo que você crie campanhas persuasivas sem custos adicionais.
            </p>
            
            <div className="flex flex-col items-center gap-3 pt-4 border-t border-white/5">
              <p className="text-[9px] text-gray-600 font-black uppercase tracking-widest">Ainda não tem uma chave?</p>
              <a 
                href="https://aistudio.google.com/app/apikey" 
                target="_blank" 
                className="text-[11px] text-white font-bold underline decoration-brand-green underline-offset-8 hover:text-brand-green transition-colors"
              >
                Obter minha chave gratuita no Google AI Studio
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-brand-bg text-white font-sans overflow-x-hidden relative">
      <header className="sticky top-0 z-50 bg-brand-bg/95 backdrop-blur-md border-b border-white/10 py-3 px-4 md:px-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img src="https://i.ibb.co/H3YgGbD/patitour-2026-01-27-T100554-149.png" alt="Logo" className="w-10 h-10" />
          <h1 className="text-xl font-black tracking-tighter uppercase leading-none hidden sm:block">
            EASY <span className="bg-gradient-to-r from-brand-green to-brand-blue bg-clip-text text-transparent italic">MAILMKT</span>
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={handleNewTemplate} className="px-3 py-2 rounded-xl text-[10px] font-black uppercase text-brand-green hover:bg-brand-green/10 transition-all border border-brand-green/20">+ Novo</button>
          <button onClick={() => setIsGalleryOpen(true)} className="px-3 py-2 rounded-xl text-[10px] font-black uppercase text-brand-blue hover:bg-brand-blue/10 transition-all border border-brand-blue/20">📂 Meus Modelos</button>
          <button onClick={handleSaveTemplate} className="px-3 py-2 rounded-xl text-[10px] font-black uppercase text-white hover:bg-white/10 transition-all border border-white/10">💾 Salvar Atual</button>
          <div className="w-px h-6 bg-white/10 mx-1 hidden sm:block"></div>
          <button onClick={copyForGmail} className="px-3 py-2 rounded-xl text-[10px] font-black uppercase text-white hover:bg-white/5 transition-all">Copiar Gmail</button>
          <button onClick={copyRawHtml} className="px-3 py-2 rounded-xl text-[10px] font-black uppercase text-brand-blue hover:bg-brand-blue/10 transition-all border border-brand-blue/20">Código HTML</button>
          <button onClick={handleDownload} className="bg-brand-blue text-black px-6 py-2.5 rounded-xl text-[11px] font-black uppercase transition-all shadow-lg shadow-brand-blue/20 active:scale-95">Baixar</button>
          <button onClick={handleLogout} className="p-2.5 rounded-xl text-red-400 hover:bg-red-500/10 transition-all ml-2" title="Sair">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>
          </button>
        </div>
      </header>

      {/* Gallery Modal */}
      {isGalleryOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsGalleryOpen(false)}></div>
          <div className="bg-[#0A1E29] border border-white/10 w-full max-w-2xl max-h-[80vh] rounded-[40px] shadow-2xl relative z-10 flex flex-col overflow-hidden">
            <div className="p-8 border-b border-white/10 flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-black uppercase tracking-tighter">Minha <span className="text-brand-blue">Biblioteca</span></h2>
                <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest mt-1">Seus modelos salvos de forma segura</p>
              </div>
              <button onClick={() => setIsGalleryOpen(false)} className="p-2 hover:bg-white/5 rounded-full transition-all text-gray-500 hover:text-white">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
              {state.savedTemplates.length === 0 ? (
                <div className="py-20 text-center space-y-4">
                  <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto text-gray-700">📂</div>
                  <p className="text-gray-500 text-sm font-medium">Você ainda não salvou nenhum modelo.</p>
                </div>
              ) : (
                state.savedTemplates.map(template => (
                  <div 
                    key={template.id} 
                    onClick={() => handleLoadTemplate(template)}
                    className="group bg-white/5 border border-white/5 p-5 rounded-3xl hover:border-brand-blue/30 hover:bg-white/[0.08] transition-all cursor-pointer flex items-center justify-between"
                  >
                    <div className="flex items-center gap-5">
                      <div className="w-12 h-12 bg-brand-blue/10 rounded-2xl flex items-center justify-center text-brand-blue">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
                      </div>
                      <div>
                        <h4 className="font-bold text-white group-hover:text-brand-blue transition-colors">{template.name}</h4>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="text-[9px] text-gray-500 uppercase font-black">{new Date(template.createdAt).toLocaleDateString()}</span>
                          <span className="w-1 h-1 bg-gray-700 rounded-full"></span>
                          <span className="text-[9px] text-gray-500 uppercase font-black truncate max-w-[150px]">{template.subject}</span>
                        </div>
                      </div>
                    </div>
                    <button 
                      onClick={(e) => handleDeleteSavedTemplate(template.id, e)}
                      className="p-3 text-gray-600 hover:text-red-500 hover:bg-red-500/10 rounded-2xl transition-all opacity-0 group-hover:opacity-100"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
                    </button>
                  </div>
                ))
              )}
            </div>
            
            <div className="p-6 bg-black/20 border-t border-white/10 text-center">
              <p className="text-[9px] text-gray-500 uppercase font-black tracking-widest leading-loose">
                Modelos salvos no IndexedDB de alta capacidade.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className={`transition-all duration-700 ease-in-out overflow-hidden ${showOnboarding ? 'max-h-[3000px] border-b border-white/5' : 'max-h-0 opacity-0'}`}>
        <div className="max-w-7xl mx-auto p-4 md:p-12 space-y-16">
          <div className="relative space-y-8">
            <div className="flex justify-between items-start relative z-10">
              <div className="space-y-2">
                <h2 className="text-[11px] font-black uppercase tracking-[0.6em] text-white">Bem-vindo ao EASY MAILMKT</h2>
                <h3 className="text-4xl md:text-6xl font-black uppercase tracking-tighter leading-none">
                  A <span className="italic bg-gradient-to-r from-brand-green to-brand-blue bg-clip-text text-transparent">FERRAMENTA</span>
                </h3>
              </div>
              <button onClick={() => setShowOnboarding(false)} className="bg-white/5 hover:bg-white/10 p-2.5 rounded-full text-gray-500 hover:text-white transition-all">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
              </button>
            </div>
            <div className="relative z-10 p-8 rounded-[40px] bg-white/5 border border-white/5 shadow-2xl backdrop-blur-xl">
              <p className="text-lg md:text-xl text-gray-200 leading-relaxed font-medium">
                O <span className="text-white font-bold">EASY MAILMKT</span> é o seu estúdio inteligente para criação de campanhas de alta conversão. Ele une o poder da Inteligência Artificial à precisão de um editor visual por blocos, permitindo que você gere conteúdos persuasivos e designs impecáveis em segundos. Nosso diferencial é a liberdade técnica: você cria e-mails com identidade visual preservada (logo, cores e fontes) e exporta um código HTML responsivo, otimizado para não cair na caixa de spam e totalmente clicável.
              </p>
            </div>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-brand-green/5 blur-[100px] rounded-full pointer-events-none" />
          </div>

          <div className="space-y-8">
            <h2 className="text-2xl font-black uppercase tracking-tight">INSTRUÇÕES DE <span className="italic text-brand-green">USO</span></h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-[#0D1F27] p-10 rounded-[32px] border border-white/5 space-y-6 hover:border-brand-green/20 transition-all">
                <div className="flex items-center gap-4 text-brand-green">
                  <div className="p-3 bg-brand-green/10 rounded-2xl">
                    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94(1.94 0 0 1-2.06 0L2 7"/></svg>
                  </div>
                  <h3 className="font-black uppercase text-sm tracking-[0.2em]">ENVIO PELO E-MAIL PESSOAL</h3>
                </div>
                <div className="space-y-5 text-sm leading-relaxed text-gray-300">
                  <p><span className="text-white font-black uppercase text-xs">Passo 1:</span> Clique em <span className="text-white font-bold">"Copiar Gmail"</span>. O design será copiado exatamente como está na tela.</p>
                  <p><span className="text-white font-black uppercase text-xs">Passo 2:</span> No seu e-mail (Gmail ou Outlook), clique em "Escrever" e dê um simples <span className="text-brand-green font-bold uppercase">Ctrl + V</span> no corpo da mensagem.</p>
                  <p className="text-[11px] text-gray-500 italic">Ideal para listas pequenas e prospecção direta B2B.</p>
                </div>
              </div>

              <div className="bg-[#0D1F27] p-10 rounded-[32px] border border-white/5 space-y-6 hover:border-brand-blue/20 transition-all">
                <div className="flex items-center gap-4 text-brand-blue">
                  <div className="p-3 bg-brand-blue/10 rounded-2xl">
                    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
                  </div>
                  <h3 className="font-black uppercase text-sm tracking-[0.2em]">FERRAMENTA PROFISSIONAL</h3>
                </div>
                <div className="space-y-5 text-sm leading-relaxed text-gray-300">
                  <p><span className="text-white font-black uppercase text-xs">Passo 1:</span> Clique em <span className="text-white font-bold">"Baixar"</span> para obter o arquivo .html otimizado.</p>
                  <p><span className="text-white font-black uppercase text-xs">Passo 2:</span> Na sua plataforma favorita (Brevo, Mailchimp, RD), escolha a opção <span className="text-brand-blue font-bold uppercase">"Importar HTML"</span>.</p>
                  <p className="text-[11px] text-gray-500 italic">Ideal para envios em massa com alta entregabilidade.</p>
                </div>
              </div>
            </div>

            {/* BLOCO DE TAGS DE PERSONALIZAÇÃO */}
            <div className="bg-[#0D1F27] p-8 md:p-10 rounded-[32px] border border-white/5 space-y-8">
              <div className="flex flex-col md:flex-row items-center gap-6">
                <div className="w-16 h-16 bg-brand-green rounded-full flex items-center justify-center flex-shrink-0 shadow-lg shadow-brand-green/20">
                  <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#0A1E29" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                </div>
                <div className="flex-1 text-center md:text-left">
                  <h3 className="text-lg md:text-xl font-black uppercase tracking-tight text-white leading-tight">COMO USAR AS TAGS DE PERSONALIZAÇÃO ({"{{NOME}}"}), ETC.)?</h3>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-20">
                <div className="space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-widest text-white border-b border-white/10 pb-2">No Gmail:</h4>
                  <p className="text-sm text-gray-400 leading-relaxed">
                    O Gmail não troca o nome automaticamente ao colar. Você deve usar uma extensão como <span className="text-brand-blue font-bold">"Yet Another Mail Merge"</span> (YAMM) ou apagar a tag {"{{NOME}}"} e digitar o nome do cliente antes de enviar cada e-mail copiado.
                  </p>
                </div>
                <div className="space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-widest text-white border-b border-white/10 pb-2">Em Ferramentas (Mailchimp/Brevo):</h4>
                  <p className="text-sm text-gray-400 leading-relaxed">
                    Elas trocam as tags automaticamente! Se você usa Mailchimp, troque o texto para <span className="font-mono text-brand-green">*|FNAME|*</span>. Se usa Brevo, use <span className="font-mono text-brand-green">{"{{ contact.FIRSTNAME }}"}</span>. Você pode editar essas tags diretamente nos blocos de texto ao lado.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {!showOnboarding && (
        <button 
          onClick={() => setShowOnboarding(true)} 
          className="mx-auto mt-6 text-[9px] font-black uppercase tracking-[0.5em] text-gray-500 hover:text-brand-green transition-all py-3 flex items-center gap-2 group"
        >
          <svg className="group-hover:-translate-y-0.5 transition-transform" xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="m18 15-6-6-6 6"/></svg>
          Rever Instruções de Uso
        </button>
      )}

      <main className="flex-grow grid grid-cols-1 lg:grid-cols-12 overflow-x-hidden lg:h-[calc(100vh-140px)]">
        <div className="lg:col-span-5 xl:col-span-4 p-4 md:p-6 overflow-y-auto custom-scrollbar border-b lg:border-b-0 lg:border-r border-white/5">
          <Editor state={state} setState={setState} onBlockFocus={scrollToBlock} />
        </div>
        <div className="lg:col-span-7 xl:col-span-8 bg-black/10 p-4 md:p-8 flex flex-col items-center overflow-y-auto relative min-h-[600px]">
          <div className="w-full max-w-2xl flex flex-col h-full space-y-4">
            
            {/* Toolbar de Visualização */}
            <div className="flex items-center justify-between bg-[#0D2531]/60 backdrop-blur-xl border border-white/10 p-2 rounded-2xl shadow-xl">
              <div className="flex items-center gap-1.5 p-1 bg-black/20 rounded-xl">
                <button 
                  onClick={() => setPreviewDevice('desktop')} 
                  className={`p-2 rounded-lg transition-all ${previewDevice === 'desktop' ? 'bg-brand-blue text-black shadow-lg shadow-brand-blue/20' : 'text-gray-500 hover:text-white'}`}
                  title="Versão Computador"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>
                </button>
                <button 
                  onClick={() => setPreviewDevice('mobile')} 
                  className={`p-2 rounded-lg transition-all ${previewDevice === 'mobile' ? 'bg-brand-blue text-black shadow-lg shadow-brand-blue/20' : 'text-gray-500 hover:text-white'}`}
                  title="Versão Celular"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>
                </button>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-[9px] font-black uppercase text-gray-500 tracking-widest hidden sm:block">Preview Inteligente</span>
                <div className="w-px h-6 bg-white/10 mx-1 hidden sm:block"></div>
                <button 
                  onClick={() => setState(prev => ({ ...prev, previewMode: prev.previewMode === 'light' ? 'dark' : 'light' }))} 
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl transition-all border font-black uppercase text-[9px] ${state.previewMode === 'dark' ? 'bg-white text-black border-white' : 'bg-transparent text-white border-white/20 hover:border-white/40'}`}
                >
                  {state.previewMode === 'dark' ? (
                    <><svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg> Ver Light</>
                  ) : (
                    <><svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg> Ver Dark</>
                  )}
                </button>
              </div>
            </div>

            {/* Container do Iframe com largura dinâmica */}
            <div className={`mx-auto flex-grow transition-all duration-500 ease-in-out h-[600px] lg:h-full rounded-3xl border border-white/5 overflow-hidden shadow-2xl bg-white relative ${previewDevice === 'mobile' ? 'max-w-[375px]' : 'w-full'}`}>
              <iframe 
                ref={iframeRef} 
                title="Preview" 
                srcDoc={generateEmailHtml(state)} 
                className={`w-full h-full border-none transition-all duration-700 ${state.previewMode === 'dark' ? 'invert hue-rotate-180' : ''}`} 
              />
            </div>
          </div>
        </div>
      </main>
      <Footer />
      
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.1); border-radius: 10px; }
      `}</style>
    </div>
  );
};

export default App;
