import { headers as nextHeaders } from "next/headers";
import { unauthorized } from "next/navigation";

import { auth } from "@/lib";

import { ProfileSettingsForm } from "./_components/profile-settings-form";

export default async function PersonalSettingsPage() {
  const headers = await nextHeaders();
  const currentSession = await auth.api.getSession({ headers });
  if (!currentSession) unauthorized();

  const sessions = await auth.api.listSessions({ headers });

  return (
    <main className="container mx-auto flex-1 space-y-6 p-6 md:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Configurações pessoais
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gerencie seu perfil e suas sessões ativas.
        </p>
      </div>
      <ProfileSettingsForm
        profile={{
          email: currentSession.user.email,
          image: currentSession.user.image ?? null,
          name: currentSession.user.name,
        }}
        sessions={sessions.map((item) => ({
          createdAt: item.createdAt.toISOString(),
          expiresAt: item.expiresAt.toISOString(),
          id: item.id,
          isCurrent: item.id === currentSession.session.id,
          updatedAt: item.updatedAt.toISOString(),
          userAgent: item.userAgent ?? null,
        }))}
      />
    </main>
  );
}
