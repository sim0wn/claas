import {
  ArrowRight,
  CheckCircle,
  CloudIcon,
  Layers,
  Lock,
  School,
  ShieldCheck,
  Terminal,
  Zap,
} from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";

import {
  Badge,
  buttonVariants,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { auth } from "@/lib";

export default async function Home() {
  const session = await auth.api.getSession({ headers: await headers() });

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Navigation */}
      <header className="sticky top-0 z-40 flex h-16 w-full items-center justify-between border-b bg-background/95 px-6 backdrop-blur supports-backdrop-filter:bg-background/60">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <CloudIcon className="size-5" />
          </div>
          <span className="text-xl font-bold tracking-tight">CLaaS</span>
        </div>
        <div className="flex items-center gap-4">
          {session?.user ? (
            <Link className={buttonVariants()} href="/organizations">
              Ir para o Painel <ArrowRight className="ml-2 size-4" />
            </Link>
          ) : (
            <Link className={buttonVariants()} href="/auth">
              Entrar <ArrowRight className="ml-2 size-4" />
            </Link>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative overflow-hidden py-24 md:py-32">
          <div className="container mx-auto px-6 text-center">
            <Badge className="mb-4" variant="secondary">
              <Zap className="mr-1 size-3 text-amber-500" /> Infraestrutura
              Educacional Multinuvem
            </Badge>
            <h1 className="mx-auto max-w-4xl text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl">
              Cloud Learning as a Service
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
              Capacite professores e alunos com ambientes de laboratório
              práticos e isolados na AWS, Azure e GCP. Desenvolvido com IaC em
              Terraform, verificação automatizada e controle de custos em tempo
              real.
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
              <Link
                className={buttonVariants({ size: "lg" })}
                href={session?.user ? "/organizations" : "/auth"}
              >
                {session?.user ? "Acessar Plataforma" : "Começar Agora"}{" "}
                <ArrowRight className="ml-2 size-4" />
              </Link>
              <a
                className={buttonVariants({ size: "lg", variant: "outline" })}
                href="https://github.com"
                rel="noreferrer"
                target="_blank"
              >
                Ver Especificações de Arquitetura
              </a>
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section className="border-t bg-muted/30 py-20">
          <div className="container mx-auto px-6">
            <div className="mb-12 text-center">
              <h2 className="text-3xl font-bold tracking-tight">
                Tudo o que você precisa para Laboratórios Cloud Modernos
              </h2>
              <p className="mt-2 text-muted-foreground">
                Conjunto completo de ferramentas para instituições, professores
                e alunos.
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <Card>
                <CardHeader>
                  <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Terminal className="size-5" />
                  </div>
                  <CardTitle className="mt-4">
                    Infraestrutura como Código com Terraform
                  </CardTitle>
                  <CardDescription>
                    Crie blueprints em Terraform HCL padrão. Provisione e
                    destrua computação, rede e armazenamento automaticamente com
                    políticas precisas de TTL.
                  </CardDescription>
                </CardHeader>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Layers className="size-5" />
                  </div>
                  <CardTitle className="mt-4">
                    Laboratórios Compartilhados e Individuais
                  </CardTitle>
                  <CardDescription>
                    Implante uma única instância compartilhada para
                    demonstrações ao vivo ou forneça sandboxes dedicados e
                    isolados para cada aluno matriculado.
                  </CardDescription>
                </CardHeader>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <CheckCircle className="size-5" />
                  </div>
                  <CardTitle className="mt-4">
                    Testes e Validações Automatizadas
                  </CardTitle>
                  <CardDescription>
                    Baterias de validação integradas testam portas abertas,
                    endpoints HTTP e configurações de serviços com pontuação
                    imediata de aprovação/reprovação e critérios de avaliação.
                  </CardDescription>
                </CardHeader>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Lock className="size-5" />
                  </div>
                  <CardTitle className="mt-4">
                    Convites Obrigatórios & RBAC
                  </CardTitle>
                  <CardDescription>
                    Fluxo rigoroso de acesso exclusivo por convite. Controles
                    baseados em funções para Administradores da Plataforma,
                    Administradores da Instituição, Professores e Alunos.
                  </CardDescription>
                </CardHeader>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <ShieldCheck className="size-5" />
                  </div>
                  <CardTitle className="mt-4">
                    Governança de Custos & Concorrência
                  </CardTitle>
                  <CardDescription>
                    Orçamentos mensais a nível de instituição, bloqueio
                    automático de implantações ao atingir limites e limpeza de
                    recursos por TTL em tempo real para evitar custos
                    imprevistos.
                  </CardDescription>
                </CardHeader>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <School className="size-5" />
                  </div>
                  <CardTitle className="mt-4">
                    Dicas Progressivas & Perguntas e Respostas
                  </CardTitle>
                  <CardDescription>
                    Envio gradual de dicas que orienta alunos em dificuldade sem
                    entregar as soluções prontas, acompanhado de tópicos de
                    discussão entre colegas e instrutores por laboratório.
                  </CardDescription>
                </CardHeader>
              </Card>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t py-8 text-center text-sm text-muted-foreground">
        <div className="container mx-auto px-6">
          <p>
            © {new Date().getFullYear()} CLaaS — Cloud Learning as a Service.
            Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
}
