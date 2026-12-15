import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/shared/PageHeader';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft, User, Phone, Mail, MapPin, Car, FileText,
  Pencil, Trash2, Plus, Clock
} from 'lucide-react';
import { toast } from 'sonner';

const STATUS_LABELS = {
  aguardando_docs: { label: 'Aguardando Docs', variant: 'outline' },
  em_andamento: { label: 'Em Andamento', variant: 'default' },
  aguardando_taxas: { label: 'Aguardando Taxas', variant: 'secondary' },
  finalizado: { label: 'Finalizado', variant: 'default' },
  cancelado: { label: 'Cancelado', variant: 'destructive' },
};

export default function ClienteDetalhe() {
  const { id } = useParams();

  const { data: cliente, isLoading } = useQuery({
    queryKey: ['cliente', id],
    queryFn: () => base44.entities.Cliente.get(id),
  });

  const { data: veiculos = [] } = useQuery({
    queryKey: ['veiculos_cliente', id],
    queryFn: () => base44.entities.Veiculo.filter({ cliente_id: id }),
  });

  const { data: processos = [] } = useQuery({
    queryKey: ['processos_cliente', id],
    queryFn: () => base44.entities.Processo.filter({ cliente_id: id }),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!cliente) {
    return (
      <div className="p-6 max-w-4xl mx-auto text-center py-20">
        <User className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
        <p className="text-muted-foreground mb-4">Cliente não encontrado.</p>
        <Link to="/app/clientes">
          <Button variant="outline" className="gap-2">
            <ArrowLeft className="w-4 h-4" /> Voltar para Clientes
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <Link to="/app/clientes" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Voltar
      </Link>

      <PageHeader
        title={cliente.nome || 'Cliente'}
        subtitle={cliente.cpf_cnpj || 'Sem CPF/CNPJ'}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Dados Cadastrais */}
        <Card className="p-5 lg:col-span-1">
          <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
            <User className="w-4 h-4 text-primary" /> Dados Cadastrais
          </h3>
          <div className="space-y-3">
            {cliente.cpf_cnpj && (
              <div className="flex items-center gap-2 text-sm">
                <FileText className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">CPF/CNPJ:</span>
                <span className="font-medium text-foreground">{cliente.cpf_cnpj}</span>
              </div>
            )}
            {cliente.telefone && (
              <div className="flex items-center gap-2 text-sm">
                <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">Telefone:</span>
                <span className="font-medium text-foreground">{cliente.telefone}</span>
              </div>
            )}
            {cliente.email && (
              <div className="flex items-center gap-2 text-sm">
                <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">E-mail:</span>
                <span className="font-medium text-foreground truncate">{cliente.email}</span>
              </div>
            )}
            {cliente.endereco && (
              <div className="flex items-start gap-2 text-sm">
                <MapPin className="w-3.5 h-3.5 text-muted-foreground mt-0.5" />
                <span className="text-muted-foreground">Endereço:</span>
                <span className="font-medium text-foreground">{cliente.endereco}</span>
              </div>
            )}
            {cliente.observacoes && (
              <div className="pt-3 border-t border-border">
                <p className="text-xs text-muted-foreground mb-1">Observações</p>
                <p className="text-sm text-foreground">{cliente.observacoes}</p>
              </div>
            )}
            {cliente.ativo !== undefined && (
              <div className="pt-3 border-t border-border">
                <Badge variant={cliente.ativo ? 'default' : 'secondary'}>
                  {cliente.ativo ? 'Ativo' : 'Inativo'}
                </Badge>
              </div>
            )}
            {cliente.ultima_alteracao_em && (
              <div className="pt-3 border-t border-border print:hidden">
                <p className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1.5">
                  <Clock className="w-3 h-3" /> Última atualização
                </p>
                <p className="text-xs text-foreground">
                  Alterado por: {cliente.ultima_alteracao_por_nome || 'Não identificado'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {new Date(cliente.ultima_alteracao_em).toLocaleString('pt-BR')}
                </p>
              </div>
            )}
          </div>
        </Card>

        {/* Veículos */}
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              <Car className="w-4 h-4 text-primary" /> Veículos ({veiculos.length})
            </h3>
            <Link to="/app/veiculos">
              <Button size="sm" variant="ghost" className="gap-1.5">
                <Plus className="w-3.5 h-3.5" /> Adicionar
              </Button>
            </Link>
          </div>
          {veiculos.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Nenhum veículo cadastrado.</p>
          ) : (
            <div className="space-y-2">
              {veiculos.map(v => (
                <div key={v.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                  <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Car className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{v.modelo} {v.marca && `- ${v.marca}`}</p>
                    <p className="text-xs text-muted-foreground">
                      {v.placa && `Placa: ${v.placa}`}
                      {v.ano && ` · Ano: ${v.ano}`}
                      {v.cor && ` · ${v.cor}`}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Processos */}
        <Card className="p-5 lg:col-span-3">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" /> Processos ({processos.length})
            </h3>
            <Link to="/app/processos/novo">
              <Button size="sm" variant="ghost" className="gap-1.5">
                <Plus className="w-3.5 h-3.5" /> Novo Processo
              </Button>
            </Link>
          </div>
          {processos.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Nenhum processo cadastrado.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {processos.map(p => {
                const status = STATUS_LABELS[p.status] || { label: p.status, variant: 'outline' };
                return (
                  <Link key={p.id} to={`/app/processos/${p.id}`}>
                    <Card className="p-4 hover:shadow-md transition-shadow cursor-pointer">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-foreground">{p.numero || `#${p.id.slice(0, 8)}`}</span>
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </div>
                      {p.valor_cobrado !== undefined && (
                        <p className="text-xs text-muted-foreground">
                          R$ {Number(p.valor_cobrado).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </p>
                      )}
                      {p.prazo_estimado && (
                        <p className="text-xs text-muted-foreground">Prazo: {new Date(p.prazo_estimado).toLocaleDateString('pt-BR')}</p>
                      )}
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}