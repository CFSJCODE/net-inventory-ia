import { LinksPanel } from "@/components/topology/links-panel";
import { PageHeader } from "@/components/page-header";

export default function TopologyLinksPage() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-3 py-8">
      <div>
        <PageHeader>
          Ligações entre equipamentos testadas continuamente. O estado de cada uma também aparece no mapa da topologia.
        </PageHeader>
      </div>
      <LinksPanel />
    </div>
  );
}
