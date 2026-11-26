const EXTERNOS = ['google.com', 'dropbox.com', 'dropboxusercontent.com', 'onedrive.live.com', '1drv.ms', 'sharepoint.com'];

// Mostra "Link externo · domínio" para documentos enviados por link pelo cliente
export default function LinkExternoBadge({ url }) {
  let host = '';
  try { host = new URL(url).hostname.toLowerCase(); } catch { return null; }
  const externo = EXTERNOS.some(d => host === d || host.endsWith('.' + d));
  if (!externo) return null;
  return (
    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium" title={url}>
      Link externo · {host}
    </span>
  );
}