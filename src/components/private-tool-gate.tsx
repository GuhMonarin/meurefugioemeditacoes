import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PrivateToolGateProps {
  title: string;
  description: string;
  redirectPath: string;
}

export function PrivateToolGate({ title, description, redirectPath }: PrivateToolGateProps) {
  return (
    <div className="rounded-3xl border border-dashed border-border bg-card px-6 py-14 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
        <Lock className="h-5 w-5" />
      </span>
      <h2 className="mt-4 font-serif text-2xl font-semibold text-foreground">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
      <p className="mx-auto mt-2 max-w-md text-xs text-muted-foreground">
        Todos os registros ficam salvos na nuvem com acesso individual e privado — visíveis apenas
        na sua conta.
      </p>
      <Button asChild className="mt-6 rounded-xl">
        <Link to="/entrar" search={{ redirect: redirectPath }}>
          Entrar ou criar conta
        </Link>
      </Button>
    </div>
  );
}
