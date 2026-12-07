import { Cloud } from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import Link from "next/link";
import { redirect, RedirectType } from "next/navigation";

import { auth } from "@/lib";
import { optionalInternalPath } from "@/validations/auth.validation";

import { SignInForm } from "./_components/sign-in-form";

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackURL?: string }>;
}) {
  const { callbackURL } = await searchParams;
  const destination = optionalInternalPath.parse(callbackURL);
  const headers = await nextHeaders();

  const session = await auth.api.getSession({ headers });
  if (session) redirect(destination ?? "/organizations", RedirectType.replace);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-muted/40 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link
            className="inline-flex items-center gap-2 font-bold text-2xl tracking-tight"
            href="/"
          >
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Cloud className="size-5" />
            </div>
            CLaaS
          </Link>
          <p className="mt-2 text-sm text-muted-foreground">
            Autentique-se para acessar o ambiente de aprendizagem virtual em
            nuvem.
          </p>
        </div>
        <SignInForm callbackURL={destination} />
      </div>
    </main>
  );
}
