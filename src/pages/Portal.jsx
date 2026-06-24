import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Shield, Smartphone, FileText, Clock, MessageCircle } from 'lucide-react';

export default function Portal() {
  const navigate = useNavigate();
  const [empresa, setEmpresa] = useState(null);
  const [codigo, setCodigo] = useState('');
  const [cpf, setCpf] = useState('');
  const [usarCpf, setUsarCpf] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    base44.entities.ConfiguracaoEmpresa.list().then(res => {
      if (res?.length > 0) setEmpresa(res[0]);
    }).catch(() => {});
  }, []);

  async function consultar(e) {
    e.preventDefault();
    setErro('');
    const codigoLimpo = codigo.trim().toUpperCase();
    if (!codigoLimpo) { setErro('Informe o código do processo.'); return; }
    if (usarCpf && !cpf.trim()) { setErro('Informe o CPF.'); return; }

    setLoading(true);
    try {
      const payload = { numero: codigoLimpo };
      if (usarCpf) payload.cpf = cpf.replace(/\D/g, '');

      const res = await base44.functions.invoke('portalConsulta', payload);
      if (res.data?.error) {
        setErro(res.data.error);
        setLoading(false);
        return;
      }

      const params = new URLSearchParams();
      if (usarCpf) params.set('cpf', cpf.replace(/\D/g, ''));
      navigate(`/portal/consulta/${encodeURIComponent(codigoLimpo)}?${params.toString()}`);
    } catch (e) {
      setErro('Erro ao consultar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  function formatarCpf(v) {
    const nums = v.replace(/\D/g, '').slice(0, 11);
    if (nums.length <= 3) return nums;
    if (nums.length <= 6) return `${nums.slice(0, 3)}.${nums.slice(3)}`;
    if (nums.length <= 9) return `${nums.slice(0, 3)}.${nums.slice(3, 6)}.${nums.slice(6)}`;
    return `${nums.slice(0, 3)}.${nums.slice(3, 6)}.${nums.slice(6, 9)}-${nums.slice(9)}`;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <header className="border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {empresa?.logo_url ? (
              <img src={empresa.logo_url} alt={empresa.nome_empresa || 'Logo'} className="h-10 w-10 rounded-lg object-cover" />
            ) : (
              <div className="h-10 w-10 rounded-lg bg-blue-600 flex items-center justify-center">
                <Shield className="w-5 h-5 text-white" />
              </div>
            )}
            <div>
              <h1 className="text-white font-bold text-lg leading-tight">
                {empresa?.nome_empresa || 'Portal do Cliente'}
              </h1>
              <p className="text-slate-400 text-xs">Acompanhe seu processo em tempo real</p>
            </div>
          </div>
          {empresa?.telefone && (
            <a
              href={`https://wa.me/${(empresa.whatsapp_numero || empresa.telefone).replace(/\D/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-white/70 hover:text-green-400 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Falar com despachante</span>
            </a>
          )}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8 sm:py-16">
        {/* Hero */}
        <div className="text-center mb-8 sm:mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm mb-4">
            <Smartphone className="w-4 h-4" />
            Acesse de qualquer dispositivo
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3">
            Consulte seu Processo
          </h2>
          <p className="text-slate-400 max-w-md mx-auto text-sm sm:text-base">
            Informe o código do processo fornecido pelo seu despachante para acompanhar o andamento.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={consultar} className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-6 sm:p-8 space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Código do Processo
            </label>
            <Input
              value={codigo}
              onChange={e => { setCodigo(e.target.value.toUpperCase()); setErro(''); }}
              placeholder="Ex: PROC-001"
              className="bg-white/5 border-white/10 text-white placeholder:text-slate-500 focus-visible:ring-blue-500 h-12 text-base"
              autoFocus
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="usarCpf"
              checked={usarCpf}
              onChange={e => setUsarCpf(e.target.checked)}
              className="w-4 h-4 rounded border-white/20 bg-white/5 accent-blue-500"
            />
            <label htmlFor="usarCpf" className="text-sm text-slate-400 cursor-pointer select-none">
              Validar com CPF (mais seguro)
            </label>
          </div>

          {usarCpf && (
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                CPF
              </label>
              <Input
                value={cpf}
                onChange={e => { setCpf(formatarCpf(e.target.value)); setErro(''); }}
                placeholder="000.000.000-00"
                maxLength={14}
                className="bg-white/5 border-white/10 text-white placeholder:text-slate-500 focus-visible:ring-blue-500 h-12 text-base"
              />
            </div>
          )}

          {erro && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-red-400 text-sm">
              {erro}
            </div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-12 text-base bg-blue-600 hover:bg-blue-500 text-white gap-2"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Search className="w-5 h-5" />
            )}
            {loading ? 'Consultando...' : 'Consultar Processo'}
          </Button>
        </form>

        {/* Features */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-10">
          <div className="text-center p-4">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center mx-auto mb-3">
              <FileText className="w-5 h-5 text-blue-400" />
            </div>
            <h3 className="text-white text-sm font-semibold mb-1">Documentos</h3>
            <p className="text-slate-500 text-xs">Veja quais documentos já foram recebidos e o que ainda falta.</p>
          </div>
          <div className="text-center p-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center mx-auto mb-3">
              <Clock className="w-5 h-5 text-emerald-400" />
            </div>
            <h3 className="text-white text-sm font-semibold mb-1">Linha do Tempo</h3>
            <p className="text-slate-500 text-xs">Acompanhe cada etapa do seu processo com atualizações reais.</p>
          </div>
          <div className="text-center p-4">
            <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center mx-auto mb-3">
              <MessageCircle className="w-5 h-5 text-orange-400" />
            </div>
            <h3 className="text-white text-sm font-semibold mb-1">Contato Direto</h3>
            <p className="text-slate-500 text-xs">Fale diretamente com seu despachante via WhatsApp quando precisar.</p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 py-4 text-center text-xs text-slate-600">
        {empresa?.nome_empresa && <span>{empresa.nome_empresa} — </span>}
        Portal de Acompanhamento de Processos
        {empresa?.email && <span> — {empresa.email}</span>}
      </footer>
    </div>
  );
}