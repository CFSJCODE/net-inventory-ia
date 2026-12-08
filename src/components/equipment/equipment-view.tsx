"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCan } from "@/components/auth/user-provider";
import { Field, SimpleSelect } from "@/components/tools/tool-shell";
import { EmptyState } from "@/components/empty-state";
import { deleteEquipment, listEquipment, readEquipmentDetail, updateEquipmentPollInterval, type EquipmentRow } from "@/app/actions/equipment-actions";
import { AUTO_INTERVALS, intervalKey, intervalMinutes, type AutoIntervalKey } from "@/lib/auto-interval";
import type { ToolResult } from "@/app/actions/tool-actions";
import { EquipmentFormDialog } from "./equipment-form-dialog";
import { EquipmentStatusPanel } from "./equipment-status-panel";
import { SwitchHealthCard } from "./switch-health-card";

async function unwrap<T>(promise: Promise<ToolResult<T>>): Promise<T> {
  const result = await promise;
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

function DeleteEquipmentDialog({ equipment, onClose, onDeleted }: { equipment: EquipmentRow | null; onClose: () => void; onDeleted: (id: string) => void }) {
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => unwrap(deleteEquipment(equipment!.id)),
    onSuccess: ({ id }) => {
      toast.success(`${equipment!.name} removido`);
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      onDeleted(id);
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <Dialog open={!!equipment} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remover {equipment?.name}?</DialogTitle>
          <DialogDescription>Sai só da lista de equipamentos, junto com as credenciais SNMP guardadas. Nada é alterado no próprio equipamento nem no inventário.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={() => remove.mutate()} disabled={remove.isPending}>
            {remove.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Remover
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Frequência da leitura automática do equipamento, no mesmo formato do "Scan automático" das Configurações. */
function AutoReadControl({ equipment }: { equipment: EquipmentRow }) {
  const canEdit = useCan("inventory.edit");
  const queryClient = useQueryClient();
  const [pollInterval, setPollInterval] = useState<AutoIntervalKey>(intervalKey(equipment.pollIntervalMinutes));
  const fieldId = `poll-${equipment.id}`;

  useEffect(() => {
    setPollInterval(intervalKey(equipment.pollIntervalMinutes));
  }, [equipment.pollIntervalMinutes]);

  const save = useMutation({
    mutationFn: () => unwrap(updateEquipmentPollInterval(equipment.id, intervalMinutes(pollInterval))),
    onSuccess: () => {
      toast.success("Configuração salva");
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <fieldset disabled={!canEdit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <Field label="Leitura automática" htmlFor={fieldId}>
        <SimpleSelect id={fieldId} value={pollInterval} onChange={setPollInterval} options={AUTO_INTERVALS} className="sm:w-52" />
      </Field>
      {canEdit && (
        <Button type="button" onClick={() => save.mutate()} disabled={save.isPending} className="w-fit">
          Salvar
        </Button>
      )}
    </fieldset>
  );
}

export function EquipmentDetailSection({ equipment }: { equipment: EquipmentRow }) {
  const canQuery = useCan("network.operate");
  const pollMs = equipment.pollIntervalMinutes ? equipment.pollIntervalMinutes * 60_000 : false;
  const detail = useQuery({
    queryKey: ["equipment-detail", equipment.id],
    queryFn: () => unwrap(readEquipmentDetail(equipment.id)),
    enabled: canQuery,
    staleTime: 30_000,
    // Relê sozinho enquanto a página estiver aberta, mesmo com a aba em segundo plano.
    refetchInterval: pollMs,
    refetchIntervalInBackground: true,
    retry: false,
  });

  return (
    <section className="flex flex-col gap-4" aria-label={`Estado de ${equipment.name}`}>
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{equipment.name}</h2>
        <p className="font-mono text-xs text-muted-foreground">
          {equipment.ip} · SNMP v{equipment.snmpVersion}
        </p>
        {equipment.notes && <p className="text-sm whitespace-pre-line text-muted-foreground">{equipment.notes}</p>}
      </div>

      {!canQuery ? (
        <p className="text-sm text-muted-foreground">Seu perfil de acesso não permite consultar equipamentos via SNMP (requer Operador ou Administrador).</p>
      ) : detail.isPending ? (
        <div className="flex flex-col gap-4">
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Lendo {equipment.ip} via SNMP…
          </p>
          <Skeleton className="h-32 w-full rounded-lg" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </div>
      ) : detail.isError && !detail.data ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-3">
            <p className="text-sm text-destructive">{detail.error.message}</p>
            <Button variant="outline" size="sm" onClick={() => detail.refetch()} disabled={detail.isFetching}>
              {detail.isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Tentar de novo
            </Button>
            {/* Mesmo sem leitura, dá para ligar ou desligar a leitura automática (que também repete a tentativa sozinha). */}
            <AutoReadControl equipment={equipment} />
          </CardContent>
        </Card>
      ) : detail.data ? (
        <>
          {detail.isError && <p className="text-sm text-destructive">Falha ao atualizar: {detail.error.message}. Mostrando a última leitura.</p>}
          <EquipmentStatusPanel data={detail.data} isFetching={detail.isFetching} onRefresh={() => detail.refetch()} controls={<AutoReadControl equipment={equipment} />} />
        </>
      ) : null}

      {/* Fora da leitura ao vivo: com a switch sem responder, o histórico gravado continua visível. */}
      <SwitchHealthCard equipmentId={equipment.id} />
    </section>
  );
}

export function EquipmentView({ initialEquipment }: { initialEquipment?: EquipmentRow[] }) {
  const canEdit = useCan("inventory.edit");
  const { data: rows, isLoading, error } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => unwrap(listEquipment()),
    initialData: initialEquipment,
  });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EquipmentRow | null>(null);
  const [deleting, setDeleting] = useState<EquipmentRow | null>(null);

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(row: EquipmentRow) {
    setEditing(row);
    setFormOpen(true);
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <CardTitle className="text-base">Equipamentos cadastrados</CardTitle>
            <CardDescription>Clique no nome de um equipamento para abrir sua página de informações SNMP.</CardDescription>
          </div>
          {canEdit && (
            <Button onClick={openNew} className="w-fit">
              <Plus className="h-3.5 w-3.5" />
              Novo equipamento
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : error ? (
            <p className="text-sm text-destructive">{error.message}</p>
          ) : !rows?.length ? (
            <EmptyState
              action={
                canEdit && (
                  <Button variant="outline" size="sm" onClick={openNew}>
                    <Plus className="h-3.5 w-3.5" />
                    Cadastrar o primeiro
                  </Button>
                )
              }
            >
              Nenhum equipamento cadastrado ainda. Cadastre um switch, roteador ou impressora com os dados de acesso SNMP para consultar seu estado.
            </EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Endereço</TableHead>
                    <TableHead>SNMP</TableHead>
                    <TableHead>Observações</TableHead>
                    {canEdit && <TableHead className="text-right">Ações</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => {
                    return (
                      <TableRow key={row.id}>
                        <TableCell className="font-medium">
                          <Link href={`/equipment/${encodeURIComponent(row.id)}`} className="text-left outline-none hover:text-primary focus-visible:underline">
                            {row.name}
                          </Link>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{row.ip}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-normal">v{row.snmpVersion}</Badge>
                        </TableCell>
                        <TableCell className="max-w-72 truncate text-muted-foreground">{row.notes ?? "—"}</TableCell>
                        {canEdit && (
                          <TableCell>
                            <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                              <Button variant="ghost" size="sm" onClick={() => openEdit(row)}>
                                <Pencil className="h-3.5 w-3.5" />
                                Editar
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setDeleting(row)} aria-label={`Remover ${row.name}`} className="text-destructive hover:text-destructive">
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <EquipmentFormDialog open={formOpen} editing={editing} onClose={() => setFormOpen(false)} onSaved={() => setFormOpen(false)} />
      <DeleteEquipmentDialog equipment={deleting} onClose={() => setDeleting(null)} onDeleted={() => {}} />
    </div>
  );
}
