import { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Cloud, UploadCloud, Loader2, Link2, CheckCircle2, Unlink, FileText, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';

const CONNECTOR_ID = '6a6aa9d2226f2241245f80d7';
const MSG_FALHA = 'Não foi possível conectar ao Google Drive. Tente novamente ou fale com o suporte.';

export default function DriveUpload({ value, onChange }) {
  const [connected, setConnected] = useState(null);
  const [email, setEmail] = useState('');
  const [uploading, setUploading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [fileName, setFileName] = useState('');
  const [mostrarLink, setMostrarLink] = useState(false);
  const fileRef = useRef(null);

  const checkStatus = async () => {
    try {
      const res = await base44.functions.invoke('driveDocumento', { acao: 'status' });
      setConnected(!!res.data?.conectado);
      setEmail(res.data?.email || '');
    } catch {
      setConnected(false);
    }
  };

  useEffect(() => { checkStatus(); }, []);

  const handleConnect = async () => {
    try {
      setConnecting(true);
      const url = await base44.connectors.connectAppUser(CONNECTOR_ID);
      const popup = window.open(url, '_blank');
      const timer = setInterval(() => {
        if (!popup || popup.closed) {
          clearInterval(timer);
          checkStatus();
          setConnecting(false);
        }
      }, 500);
    } catch (e) {
      toast.error(MSG_FALHA);
      setConnecting(false);
    }
  };

  const handleTrocarConta = async () => {
    try {
      await base44.connectors.disconnectAppUser(CONNECTOR_ID);
      setConnected(false); setEmail(''); onChange(''); setFileName('');
      await handleConnect();
    } catch {
      toast.error(MSG_FALHA);
    }
  };

  const handleDisconnect = async () => {
    try {
      await base44.connectors.disconnectAppUser(CONNECTOR_ID);
      setConnected(false); setEmail(''); onChange(''); setFileName('');
      toast.success('Google Drive desconectado.');
    } catch {
      toast.error(MSG_FALHA);
    }
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { toast.error('Arquivo excede 10MB.'); return; }
    setUploading(true);
    try {
      const dataUrl = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result);
        r.onerror = rej;
        r.readAsDataURL(file);
      });
      const base64 = String(dataUrl).split(',')[1];
      const res = await base44.functions.invoke('driveDocumento', {
        acao: 'upload',
        file_data: base64,
        file_name: file.name,
      });
      if (res.data?.sucesso && res.data?.file_url) {
        onChange(res.data.file_url, { drive_file_id: res.data.file_id, tamanho_kb: res.data.tamanho_kb });
        setFileName(res.data.nome || file.name);
        toast.success('Arquivo enviado ao Google Drive. Ele fica privado na sua conta.');
      } else {
        toast.error(res.data?.error || MSG_FALHA);
      }
    } catch (err) {
      toast.error(err?.response?.data?.error || MSG_FALHA);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label>Arquivo do documento</Label>
        {connected === null ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
        ) : connected ? (
          <button type="button" onClick={handleDisconnect} className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-1">
            <Unlink className="w-3 h-3" /> Desconectar
          </button>
        ) : (
          <button type="button" onClick={handleConnect} disabled={connecting} className="text-xs text-primary hover:underline flex items-center gap-1 font-medium">
            {connecting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Cloud className="w-3.5 h-3.5" />} Conectar Google Drive
          </button>
        )}
      </div>

      {connected && (
        <>
          <div className="flex items-center gap-2 text-xs text-emerald-600 min-w-0">
            <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="font-medium truncate min-w-0 flex-1">Drive conectado{email ? `: ${email}` : ''}</span>
            <button type="button" onClick={handleTrocarConta} disabled={connecting} className="ml-auto text-primary hover:underline font-medium flex-shrink-0 min-h-11 sm:min-h-0">
              Trocar conta
            </button>
          </div>

          {value && !uploading ? (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200">
              <FileText className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-emerald-800 truncate">{fileName || 'Arquivo enviado'}</p>
                <a href={value} target="_blank" rel="noopener noreferrer" className="text-xs text-emerald-600 hover:underline truncate block">Abrir no Drive</a>
              </div>
              <Button type="button" size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { onChange(''); setFileName(''); }}>
                Trocar
              </Button>
            </div>
          ) : (
            <label className={`flex flex-col items-center justify-center gap-2 p-6 border-2 border-dashed rounded-lg cursor-pointer transition-colors ${uploading ? 'border-primary bg-primary/5' : 'border-border hover:border-primary hover:bg-muted/40'}`}>
              {uploading ? <Loader2 className="w-6 h-6 text-primary animate-spin" /> : <UploadCloud className="w-6 h-6 text-muted-foreground" />}
              <span className="text-sm font-medium text-foreground">
                {uploading ? 'Enviando ao Drive...' : 'Clique para enviar PDF, JPG ou PNG'}
              </span>
              <span className="text-xs text-muted-foreground">Até 10 MB. O arquivo fica privado no seu Google Drive.</span>
              <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={handleFile} />
            </label>
          )}
        </>
      )}

      {!connected && (
        <div className="p-3 rounded-lg bg-muted/40 border border-dashed border-border text-center">
          <Cloud className="w-6 h-6 text-muted-foreground mx-auto mb-1.5" />
          <p className="text-xs text-muted-foreground">
            Conecte seu Google Drive para enviar arquivos direto (sem gastar créditos). Ou cole um link manualmente abaixo.
          </p>
        </div>
      )}

      <div className="rounded-lg border border-border min-w-0">
        <button
          type="button"
          onClick={() => setMostrarLink(v => !v)}
          className="flex w-full min-h-11 items-center justify-between gap-2 px-3 py-2 text-left"
        >
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Link2 className="w-3.5 h-3.5" /> Ou cole um link
          </span>
          <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${mostrarLink ? 'rotate-180' : ''}`} />
        </button>
        {!mostrarLink && value && (
          <p className="px-3 pb-2 text-xs text-muted-foreground break-all line-clamp-2">{value}</p>
        )}
        {mostrarLink && (
          <div className="px-3 pb-3 space-y-1.5 min-w-0">
            <Input
              value={value}
              onChange={e => { onChange(e.target.value); setFileName(''); }}
              placeholder="https://drive.google.com/..."
              className="text-sm"
            />
            {value && <p className="text-[11px] text-muted-foreground break-all">{value}</p>}
          </div>
        )}
      </div>
    </div>
  );
}