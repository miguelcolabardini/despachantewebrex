import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Shield, CheckCircle, AlertCircle, PenLine, Download, FileText } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';

export default function PortalAssinatura() {
  const { token } = useParams();
  const [searchParams] = useSearchParams();
  const docId = searchParams.get('doc');

  const [cpf, setCpf] = useState('');
  const [validated, setValidated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');
  const [assinatura, setAssinatura] = useState(null);
  const [cliente, setCliente] = useState(null);
  const [nome, setNome] = useState('');
  const [signing, setSigning] = useState(false);

  async function validar(e) {
    e.preventDefault();
    setErro('');
    if (cpf.replace(/\D/g, '').length !== 11) { setErro('CPF incompleto.'); return; }
    setLoading(true);
    try {
      const res = await base44.functions.invoke('portalAssinaturaInfo', {
        portal_token: token,
        cpf: cpf.replace(/\D/g, ''),
        assinatura_id: docId,
      });
      if (res.data?.error) { setErro(res.data.error); setLoading(false); return; }
      setAssinatura(res.data.assinatura);
      setCliente(res.data.cliente);
      setNome(res.data.cliente?.nome || '');
      setValidated(true);
    } catch (e) {
      setErro(e?.response?.data?.error || e?.message || 'Erro ao validar acesso.');
    } finally { setLoading(false); }
  }

  async function assinar() {
    if (!nome.trim() || cpf.replace(/\D/g, '').length !== 11) {
      toast.error('Preencha nome e CPF.');
      return;
    }
    setSigning(true);
    try {
      const res = await base44.functions.invoke('portalAssinarDocumento', {
        assinatura_id: assinatura.id,
        processo_id: assinatura.processo_id,
        portal_token: token,
        nome: nome.trim(),
        cpf: cpf.replace(/\D/g, ''),
      });
      if (res.data?.error) { toast.error(res.data.error); }
      else { toast.success('Documento assinado com sucesso!'); setAssinatura(prev => ({ ...prev, status: 'assinado', assinado_em: new Date().toISOString(), nome_assinante: nome })); }
    } catch { toast.error('Erro ao assinar.'); }
    finally { setSigning(false); }
  }

  // CPF gate
  if (!validated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center px-4">
        <div className="text-center max-w-sm w-full">
          <div className="w-16 h-16 rounded-2xl bg-purple-500/10 flex items-center justify-center mx-auto mb-4">
            <PenLine className="w-8 h-8 text-purple-400" />
          </div>
          <h2 className="text-white text-lg font-bold mb-2">Assinatura Digital</h2>
          <p className="text-slate-400 text-sm mb-6">Informe seu CPF para acessar o documento para assinatura.</p>
          <form onSubmit={validar} className="space-y-3">
            <input
              className="w-full h-12 text-base border border-white/10 rounded-lg px-4 bg-white/5 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
              placeholder="000.000.000-00"
              value={cpf}
              onChange={(e) => {
                const nums = e.target.value.replace(/\D/g, '').slice(0, 11);
                let f = nums;
                if (nums.length > 3) f = `${nums.slice(0, 3)}.${nums.slice(3)}`;
                if (nums.length > 6) f = `${nums.slice(0, 3)}.${nums.slice(3, 6)}.${nums.slice(6)}`;
                if (nums.length > 9) f = `${nums.slice(0, 3)}.${nums.slice(3, 6)}.${nums.slice(6, 9)}-${nums.slice(9)}`;
                setCpf(f);
              }}
            />
            <button type="submit" className="w-full h-12 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-medium transition-colors disabled:opacity-50" disabled={loading}>
              {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto" /> : 'Acessar Documento'}
            </button>
          </form>
          {erro && <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-red-400 text-sm mt-3">{erro}</div>}
        </div>
      </div>
    );
  }

  const jaAssinado = assinatura?.status === 'assinado';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        {/* Restricted signature card — no navigation links */}
        <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-8">
          <div className="text-center mb-6">
            <div className={`w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center ${jaAssinado ? 'bg-emerald-500/10' : 'bg-purple-500/10'}`}>
              {jaAssinado ? <CheckCircle className="w-8 h-8 text-emerald-400" /> : <PenLine className="w-8 h-8 text-purple-400" />}
            </div>
            <h2 className="text-white text-lg font-bold mb-1">
              {jaAssinado ? 'Documento Assinado' : 'Assinatura Digital'}
            </h2>
            <p className="text-slate-400 text-sm">{cliente?.nome}</p>
          </div>

          {/* Document info */}
          <div className="bg-white/5 rounded-xl p-4 mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center flex-shrink-0">
                <FileText className="w-5 h-5 text-blue-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{assinatura?.documento_nome || 'Documento'}</p>
                <p className="text-xs text-slate-400">Documento para assinatura</p>
              </div>
              {assinatura?.file_url && (
                <a href={assinatura.file_url} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition-colors flex-shrink-0">
                  <Download className="w-3.5 h-3.5" /> Ver
                </a>
              )}
            </div>
          </div>

          {jaAssinado ? (
            <div className="text-center">
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 mb-4">
                <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                <p className="text-sm text-emerald-300 font-medium">Este documento já foi assinado.</p>
                {assinatura.assinado_em && (
                  <p className="text-xs text-slate-400 mt-1">
                    {format(parseISO(assinatura.assinado_em), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                  </p>
                )}
                {assinatura.nome_assinante && (
                  <p className="text-xs text-slate-400">Assinado por: {assinatura.nome_assinante}</p>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Sign form */}
              <div className="space-y-3 mb-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Nome completo</label>
                  <input
                    className="w-full h-11 text-sm border border-white/10 rounded-lg px-3 bg-white/5 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="Seu nome completo"
                    value={nome}
                    onChange={e => setNome(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">CPF</label>
                  <input
                    className="w-full h-11 text-sm border border-white/10 rounded-lg px-3 bg-white/5 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 opacity-70"
                    value={cpf}
                    readOnly
                  />
                </div>
              </div>

              <div className="bg-purple-500/5 border border-purple-500/10 rounded-lg p-3 mb-4">
                <p className="text-xs text-slate-400">
                  Ao assinar, você declara estar de acordo com o conteúdo deste documento. Sua assinatura será registrada com data, hora e IP para fins de validação.
                </p>
              </div>

              <button
                onClick={assinar}
                disabled={signing || !nome.trim()}
                className="w-full h-12 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {signing ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <PenLine className="w-5 h-5" />}
                {signing ? 'Assinando...' : 'Assinar Documento'}
              </button>
            </>
          )}
        </div>

        {/* Security footer — no navigation */}
        <div className="text-center mt-6">
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Shield className="w-3.5 h-3.5" />
            Ambiente seguro · Assinatura com validação jurídica
          </div>
        </div>
      </div>
    </div>
  );
}