import { PageHeader } from "@/components/page-header";
import { GlobalStatusPanel } from "@/components/global-status/global-status-panel";

export default function GlobalStatusPage() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-3 py-8">
      <PageHeader />
      <GlobalStatusPanel />
    </div>
  );
}
