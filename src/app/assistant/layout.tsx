import { requireSession } from "@/lib/auth/server";
import { can } from "@/lib/auth/permissions";
import { PageHeader } from "@/components/page-header";
import { AssistantNavigation } from "@/components/ai/assistant-navigation";
import { AssistantConversationProvider } from "@/components/ai/assistant-conversation";

export default async function AssistantLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSession();
  if (!can(user.role, "ai.use")) {
    return <p className="m-6 rounded-xl border glass p-6 text-sm text-muted-foreground">Seu perfil de acesso não inclui os recursos de IA.</p>;
  }
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <PageHeader title="Assistente IA">Configure sua IA, acompanhe o consumo e converse sobre a sua rede.</PageHeader>
      <AssistantNavigation />
      <AssistantConversationProvider>{children}</AssistantConversationProvider>
    </div>
  );
}
