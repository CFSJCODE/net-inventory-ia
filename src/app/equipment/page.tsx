import type { Metadata } from "next";
import { EquipmentView } from "@/components/equipment/equipment-view";
import { listEquipment } from "@/app/actions/equipment-actions";

export const metadata: Metadata = {
  title: "Equipamentos",
};

export default async function EquipmentPage() {
  // Busca a lista no servidor para o primeiro parágrafo já chegar pronto, sem esperar a
  // viagem cliente→servidor que o useQuery faria sozinho (mesmo padrão de /inventory).
  const result = await listEquipment();

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-3 py-8">
      <p className="text-sm text-muted-foreground">
        Cadastre os switches e roteadores gerenciáveis e acompanhe o hardware e cada porta em tempo real via SNMP.
      </p>
      <EquipmentView initialEquipment={result.ok ? result.data : undefined} />
    </div>
  );
}
