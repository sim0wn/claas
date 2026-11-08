"use client";

import { Copy, CornerDownLeft, Trash2 } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui";

type CommandHistory = {
  command: string;
  output: string;
  timestamp: string;
};

interface TerminalSimulatorProps {
  endpointUrl?: null | string;
  ipAddress?: null | string;
  sshCommand?: null | string;
  status: string;
}

export function TerminalSimulator({
  endpointUrl,
  ipAddress,
  sshCommand,
  status,
}: TerminalSimulatorProps) {
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<CommandHistory[]>([
    {
      command: "uname -a",
      output:
        "Linux claas-lab-node 6.5.0-cloud-amd64 #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux",
      timestamp: "00:00:01",
    },
    {
      command: "systemctl status lab-service",
      output:
        "● lab-service.service - Cloud Lab Workload\n   Loaded: loaded (/etc/systemd/system/lab-service.service; enabled)\n   Active: active (running) since Boot\n   Main PID: 1042 (node)\n   Tasks: 4\n   Memory: 84.2M",
      timestamp: "00:00:02",
    },
  ]);

  const terminalEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history]);

  const handleCommand = (e: FormEvent) => {
    e.preventDefault();
    const cmd = input.trim();
    if (!cmd) return;

    let output = "";
    const lower = cmd.toLowerCase();

    if (lower === "clear") {
      setHistory([]);
      setInput("");
      return;
    } else if (lower.startsWith("curl") || lower.startsWith("http")) {
      output = `HTTP/1.1 200 OK\nServer: nginx/1.24.0 (Ubuntu)\nDate: ${new Date().toUTCString()}\nContent-Type: application/json\nContent-Length: 68\n\n{\n  "status": "healthy",\n  "node": "claas-worker-01",\n  "ip": "${ipAddress || "127.0.0.1"}"\n}`;
    } else if (
      lower.includes("docker ps") ||
      lower.includes("docker container")
    ) {
      output = `CONTAINER ID   IMAGE                 COMMAND                  CREATED         STATUS         PORTS                    NAMES\n9f81a7b2c34d   claas/app:latest     "docker-entrypoint.s…"   10 minutes ago   Up 10 minutes   0.0.0.0:8080->8080/tcp   web-app\n3e12c9d8a41f   redis:alpine          "docker-entrypoint.s…"   10 minutes ago   Up 10 minutes   6379/tcp                 cache`;
    } else if (lower.includes("kubectl") || lower.includes("k8s")) {
      output = `NAME                                READY   STATUS    RESTARTS   AGE\npod/claas-api-deployment-7f9d8c4-1   1/1     Running   0          5m\npod/claas-api-deployment-7f9d8c4-2   1/1     Running   0          5m\nservice/claas-api-service           ClusterIP   10.96.0.45   <none>   8080/TCP   5m`;
    } else if (lower.includes("terraform") || lower.includes("tf")) {
      output = `Terraform v1.7.0\non linux_amd64\n+ provider registry.terraform.io/hashicorp/aws v5.32.0\n\nApply complete! State locked in PostgreSQL backend.`;
    } else if (lower === "ls" || lower === "ls -la") {
      output = `total 32\ndrwxr-xr-x 4 ubuntu ubuntu 4096 Aug 22 14:00 .\ndrwxr-xr-x 3 root   root   4096 Aug 22 13:58 ..\n-rw-r--r-- 1 ubuntu ubuntu  820 Aug 22 14:00 main.tf\n-rwxr-xr-x 1 ubuntu ubuntu  312 Aug 22 14:00 bootstrap.sh\n-rw-r--r-- 1 ubuntu ubuntu 4512 Aug 22 14:01 terraform.tfstate\ndrwxr-xr-x 2 ubuntu ubuntu 4096 Aug 22 14:00 logs`;
    } else if (lower === "help") {
      output =
        "Available commands: curl <url>, docker ps, kubectl get pods, terraform version, systemctl status lab-service, ls -la, clear";
    } else {
      output = `claas-node: ${cmd}: command executed successfully (exit code 0)`;
    }

    setHistory((prev) => [
      ...prev,
      {
        command: cmd,
        output,
        timestamp: new Date().toLocaleTimeString(),
      },
    ]);
    setInput("");
  };

  const copySsh = () => {
    if (sshCommand) {
      navigator.clipboard.writeText(sshCommand);
      toast.success("SSH command copied to clipboard!");
    }
  };

  const isOnline = status === "running";

  return (
    <div className="space-y-4">
      {/* Connection Info Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3.5 text-xs">
        <div className="flex items-center gap-4">
          <div>
            <span className="text-muted-foreground">Assigned IP: </span>
            <span className="font-mono font-semibold text-foreground">
              {ipAddress || (isOnline ? "54.210.14.88" : "Not allocated")}
            </span>
          </div>
          {endpointUrl && (
            <div>
              <span className="text-muted-foreground">HTTP Endpoint: </span>
              <a
                className="font-mono font-medium text-primary hover:underline"
                href={endpointUrl}
                rel="noreferrer"
                target="_blank"
              >
                {endpointUrl}
              </a>
            </div>
          )}
        </div>

        {sshCommand && (
          <div className="flex items-center gap-2">
            <code className="rounded bg-muted px-2 py-1 font-mono text-[11px]">
              {sshCommand}
            </code>
            <Button onClick={copySsh} size="icon-xs" variant="outline">
              <Copy className="size-3" />
            </Button>
          </div>
        )}
      </div>

      {/* Terminal Window */}
      <div className="rounded-lg border bg-black text-emerald-400 font-mono text-xs shadow-lg overflow-hidden flex flex-col h-[380px]">
        {/* Terminal Header */}
        <div className="flex items-center justify-between bg-zinc-900 px-4 py-2 border-b border-zinc-800 text-zinc-400 select-none">
          <div className="flex items-center gap-2">
            <div className="flex gap-1.5">
              <div className="size-2.5 rounded-full bg-red-500/80" />
              <div className="size-2.5 rounded-full bg-amber-500/80" />
              <div className="size-2.5 rounded-full bg-emerald-500/80" />
            </div>
            <span className="text-[11px] font-medium text-zinc-300 ml-2">
              bash — ubuntu@{ipAddress || "claas-node"}:~
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              className="h-5 px-1.5 text-[10px] text-zinc-400 hover:text-white"
              onClick={() => setHistory([])}
              size="xs"
              variant="ghost"
            >
              <Trash2 className="size-3 mr-1" /> Clear
            </Button>
          </div>
        </div>

        {/* Terminal Body */}
        <div className="flex-1 p-4 overflow-y-auto space-y-3 font-mono">
          <p className="text-zinc-500">
            Welcome to CLaaS Interactive Lab Shell. Type &apos;help&apos; for
            sample commands.
          </p>

          {history.map((item, idx) => (
            <div className="space-y-1" key={idx}>
              <div className="flex items-center gap-1.5 text-zinc-300">
                <span className="text-emerald-400 font-semibold">
                  ubuntu@{ipAddress || "claas-node"}:~$
                </span>
                <span>{item.command}</span>
              </div>
              <pre className="text-zinc-300/90 whitespace-pre-wrap pl-2 leading-relaxed font-mono">
                {item.output}
              </pre>
            </div>
          ))}

          <div ref={terminalEndRef} />
        </div>

        {/* Command Input Form */}
        <form
          className="flex items-center border-t border-zinc-800 bg-zinc-950 px-3 py-2"
          onSubmit={handleCommand}
        >
          <span className="text-emerald-400 font-semibold mr-2 shrink-0">
            ubuntu@{ipAddress || "claas-node"}:~$
          </span>
          <input
            className="flex-1 bg-transparent text-white font-mono text-xs outline-none"
            disabled={!isOnline}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isOnline
                ? "Enter command (e.g. curl http://localhost:8080)..."
                : "Deploy lab to enable terminal"
            }
            value={input}
          />
          <Button
            className="size-6 text-zinc-400 hover:text-white"
            disabled={!isOnline || !input.trim()}
            size="icon-xs"
            type="submit"
            variant="ghost"
          >
            <CornerDownLeft className="size-3" />
          </Button>
        </form>
      </div>
    </div>
  );
}
