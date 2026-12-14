import { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Bot, X, Send, Sparkles, Loader2, MessageSquare } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

const SUGESTOES = [
  'Quais processos estão atrasados?',
  'Quanto recebi este mês?',
  'Quais documentos aguardam aprovação?',
  'Quais assinaturas estão pendentes?',
  'Quem acessou o portal hoje?',
];

const ROTAS_SEM_BOTAO = /\/app\/(processos\/[^/]+|clientes\/[^/]+|orcamentos\/[^/]+|configuracoes|minha-conta|equipe)$/;

export default function AssistenteIA() {
  const navigate = useNavigate();
  const location = useLocation();
  const [modalAberto, setModalAberto] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [mensagens, setMensagens] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [mensagens, loading]);

  // Some enquanto um modal estiver aberto, para não cobrir botões de ação
  useEffect(() => {
    const verificar = () => setModalAberto(!!document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]'));
    verificar();
    const obs = new MutationObserver(verificar);
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] });
    return () => obs.disconnect();
  }, []);

  async function enviar(pergunta) {
    const texto = (pergunta || input).trim();
    if (!texto || loading) return;

    const novasMensagens = [...mensagens, { role: 'user', content: texto }];
    setMensagens(novasMensagens);
    setInput('');
    setLoading(true);

    try {
      const historico = novasMensagens.slice(-6).map(m => ({ role: m.role, content: m.content }));
      const res = await base44.functions.invoke('aiAssistente', { pergunta: texto, historico });

      if (res.data?.error) {
        setMensagens([...novasMensagens, { role: 'assistant', content: `Erro: ${res.data.error}` }]);
      } else {
        setMensagens([...novasMensagens, {
          role: 'assistant',
          content: res.data.resposta,
          acoes: res.data.acoes_sugeridas || [],
        }]);
      }
    } catch {
      setMensagens([...novasMensagens, { role: 'assistant', content: 'Erro ao conectar com o assistente. Tente novamente.' }]);
    } finally {
      setLoading(false);
    }
  }

  function handleAcao(link) {
    navigate(link);
    setAberto(false);
  }

  return (
    <>
      {/* Botão flutuante */}
      {!aberto && !modalAberto && !ROTAS_SEM_BOTAO.test(location.pathname) && (
        <button
          onClick={() => setAberto(true)}
          className="fixed bottom-4 right-4 lg:bottom-6 lg:right-6 z-40 w-12 h-12 lg:w-14 lg:h-14 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 text-white shadow-lg shadow-purple-500/30 hover:shadow-purple-500/50 hover:scale-105 transition-all flex items-center justify-center group"
          title="Assistente IA"
          aria-label="Abrir assistente IA"
        >
          <Bot className="w-6 h-6" />
          <span className="absolute -top-1 -right-1 w-3 h-3 bg-green-400 rounded-full border-2 border-white" />
          <span className="hidden lg:block absolute right-full mr-3 px-3 py-1.5 bg-popover text-popover-foreground text-xs font-medium rounded-lg shadow-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
            Assistente IA
          </span>
        </button>
      )}

      {/* Painel lateral */}
      {aberto && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setAberto(false)} />

          {/* Painel */}
          <div className="relative w-full max-w-md bg-card border-l border-border shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-border bg-gradient-to-r from-purple-600/10 to-blue-600/10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                    Assistente IA
                    <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full font-medium">Online</span>
                  </h2>
                  <p className="text-xs text-muted-foreground">Usa dados reais do sistema</p>
                </div>
              </div>
              <button onClick={() => setAberto(false)} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
                <X className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>

            {/* Mensagens */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {mensagens.length === 0 && (
                <div className="text-center py-8">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-100 to-blue-100 flex items-center justify-center mx-auto mb-4">
                    <Sparkles className="w-7 h-7 text-purple-600" />
                  </div>
                  <h3 className="text-sm font-bold text-foreground mb-1">Olá! Sou seu assistente IA</h3>
                  <p className="text-xs text-muted-foreground mb-5 max-w-xs mx-auto">
                    Posso responder sobre processos, clientes, financeiro, documentos, assinaturas e portal. Tudo baseado nos dados reais do sistema.
                  </p>
                  <div className="space-y-2 text-left">
                    <p className="text-xs font-semibold text-muted-foreground px-1">Sugestões:</p>
                    {SUGESTOES.map((s, i) => (
                      <button
                        key={i}
                        onClick={() => enviar(s)}
                        className="w-full text-left px-3 py-2.5 rounded-lg bg-muted/50 hover:bg-muted text-sm text-foreground/80 hover:text-foreground transition-colors flex items-center gap-2"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-purple-500 flex-shrink-0" />
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {mensagens.map((msg, i) => (
                <div key={i} className={msg.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                  <div className={msg.role === 'user' ? 'max-w-[85%]' : 'max-w-[90%] w-full'}>
                    {msg.role === 'user' ? (
                      <div className="bg-gradient-to-br from-purple-600 to-blue-600 text-white px-4 py-2.5 rounded-2xl rounded-tr-sm text-sm">
                        {msg.content}
                      </div>
                    ) : (
                      <div className="bg-muted/50 px-4 py-3 rounded-2xl rounded-tl-sm">
                        <ReactMarkdown className="text-sm text-foreground prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1 prose-li:my-0">
                          {msg.content}
                        </ReactMarkdown>
                        {msg.acoes && msg.acoes.length > 0 && (
                          <div className="flex flex-wrap gap-2 mt-3">
                            {msg.acoes.map((acao, j) => (
                              <button
                                key={j}
                                onClick={() => handleAcao(acao.link)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-xs font-medium transition-colors border border-primary/20"
                              >
                                {acao.texto}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="bg-muted/50 px-4 py-3 rounded-2xl rounded-tl-sm flex items-center gap-2">
                    <Loader2 className="w-4 h-4 text-purple-500 animate-spin" />
                    <span className="text-sm text-muted-foreground">Analisando dados...</span>
                  </div>
                </div>
              )}
            </div>

            {/* Input */}
            <div className="border-t border-border p-3">
              <form
                onSubmit={(e) => { e.preventDefault(); enviar(); }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  placeholder="Pergunte sobre processos, clientes, financeiro..."
                  className="flex-1 h-10 px-3.5 text-sm bg-muted/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/30 focus:border-purple-500/30 transition-all"
                  disabled={loading}
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600 text-white flex items-center justify-center hover:opacity-90 disabled:opacity-40 transition-opacity flex-shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
              <p className="text-[10px] text-muted-foreground/60 text-center mt-2">
                Respostas instantâneas com dados reais do sistema. Sem consumo de créditos de IA.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}