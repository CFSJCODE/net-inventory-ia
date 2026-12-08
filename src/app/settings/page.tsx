import { SettingsForm } from "@/components/settings-form";
import { PageHeader } from "@/components/page-header";

export default function SettingsPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-3 py-8">
      <div>
        <PageHeader>Scan da rede, regras de IP, notificações e manutenção do inventário.</PageHeader>
      </div>
      <SettingsForm />
    </div>
  );
}
