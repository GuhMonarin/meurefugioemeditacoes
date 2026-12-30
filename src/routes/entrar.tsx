import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BookOpen, Loader2, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const authSearchSchema = z.object({
  redirect: z.string().optional(),
});

export const Route = createFileRoute("/entrar")({
  validateSearch: (search) => authSearchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Entrar — Meu Refúgio" },
      {
        name: "description",
        content:
          "Acesse ou crie sua conta privada no Meu Refúgio para guardar suas meditações e sermões.",
      },
    ],
  }),
  component: AuthPage,
});

function translateAuthError(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes("invalid login credentials")) {
    return "E-mail ou senha incorretos. Confira os dados e tente novamente.";
  }
  if (normalized.includes("user already registered")) {
    return "Já existe uma conta cadastrada com este e-mail. Tente entrar.";
  }
  if (normalized.includes("password should be at least")) {
    return "A senha precisa ter pelo menos 6 caracteres.";
  }
  if (normalized.includes("email not confirmed")) {
    return "Confirme seu e-mail no link enviado para sua caixa de entrada antes de entrar.";
  }
  if (normalized.includes("rate limit")) {
    return "Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.";
  }
  return "Não foi possível concluir agora. Verifique os dados e tente novamente.";
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

type AuthMode = "signin" | "signup" | "reset";

function AuthPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const search = Route.useSearch();

  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  useEffect(() => {
    if (!loading && user) {
      const target =
        search.redirect && search.redirect.startsWith("/") && !search.redirect.startsWith("//")
          ? search.redirect
          : "/";
      void navigate({ to: target, replace: true });
    }
  }, [loading, navigate, search.redirect, user]);

  async function handleGoogleSignIn() {
    setErrorMessage("");
    setInfoMessage("");
    setGoogleLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if ("error" in result && result.error) {
        setErrorMessage("Não foi possível entrar com o Google agora. Tente novamente.");
      }
    } catch {
      setErrorMessage("Não foi possível entrar com o Google agora. Tente novamente.");
    } finally {
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage("");
    setInfoMessage("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage("Informe seu endereço de e-mail.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo: `${window.location.origin}/entrar`,
        });
        if (error) {
          setErrorMessage(translateAuthError(error.message));
        } else {
          setInfoMessage(
            "Se existir uma conta com este e-mail, enviamos um link para redefinir sua senha.",
          );
        }
        return;
      }

      if (password.length < 6) {
        setErrorMessage("A senha precisa ter pelo menos 6 caracteres.");
        return;
      }

      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          setErrorMessage(translateAuthError(error.message));
        } else {
          toast.success("Bem-vindo de volta ao Meu Refúgio.");
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: name.trim() ? { full_name: name.trim() } : {},
          },
        });
        if (error) {
          setErrorMessage(translateAuthError(error.message));
        } else if (data.session) {
          toast.success("Conta criada! Bem-vindo ao Meu Refúgio.");
        } else {
          setInfoMessage(
            "Conta criada! Confira seu e-mail para confirmar o cadastro e começar a escrever.",
          );
        }
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-container flex min-h-[calc(100vh-4rem)] items-center justify-center">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-7 shadow-xs sm:p-9">
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-xs">
            <BookOpen className="h-6 w-6" />
          </span>
          <h1 className="mt-4 font-serif text-2xl font-semibold tracking-tight text-foreground">
            {mode === "signin"
              ? "Entrar no Meu Refúgio"
              : mode === "signup"
                ? "Criar sua conta privada"
                : "Recuperar senha"}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {mode === "reset"
              ? "Informe seu e-mail para receber o link de redefinição."
              : "Suas meditações e sermões ficam salvos com privacidade e visíveis apenas para você."}
          </p>
        </div>

        {mode !== "reset" && (
          <>
            <div className="mt-6 flex rounded-xl bg-muted p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setErrorMessage("");
                  setInfoMessage("");
                }}
                className={cn(
                  "flex-1 cursor-pointer rounded-lg py-2 text-sm font-medium transition-colors",
                  mode === "signin"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setErrorMessage("");
                  setInfoMessage("");
                }}
                className={cn(
                  "flex-1 cursor-pointer rounded-lg py-2 text-sm font-medium transition-colors",
                  mode === "signup"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Criar conta
              </button>
            </div>

            <button
              type="button"
              disabled={googleLoading || submitting}
              onClick={() => void handleGoogleSignIn()}
              className="mt-5 flex h-10 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-google-border/45 bg-google-background px-4 text-sm font-medium text-google-foreground shadow-2xs transition-colors hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
              Continuar com Google
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              <span>ou com e-mail</span>
              <span className="h-px flex-1 bg-border" />
            </div>
          </>
        )}

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 space-y-4">
          {mode === "signup" && (
            <div className="space-y-1.5">
              <Label htmlFor="auth-name">Como prefere ser chamado (opcional)</Label>
              <Input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Seu nome"
                className="h-10 rounded-xl bg-background"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="auth-email">E-mail</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="voce@exemplo.com"
                className="h-10 rounded-xl bg-background pl-9"
              />
            </div>
          </div>

          {mode !== "reset" && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="auth-password">Senha</Label>
                {mode === "signin" && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode("reset");
                      setErrorMessage("");
                      setInfoMessage("");
                    }}
                    className="cursor-pointer text-xs font-medium text-primary hover:underline"
                  >
                    Esqueci minha senha
                  </button>
                )}
              </div>
              <Input
                id="auth-password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Mínimo de 6 caracteres"
                className="h-10 rounded-xl bg-background"
              />
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-xs leading-relaxed text-destructive"
            >
              {errorMessage}
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="rounded-xl border border-primary/25 bg-secondary/60 px-3.5 py-2.5 text-xs leading-relaxed text-secondary-foreground"
            >
              {infoMessage}
            </div>
          )}

          <Button
            type="submit"
            disabled={submitting || googleLoading}
            className="h-10 w-full gap-2 rounded-xl"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "signin"
              ? "Entrar"
              : mode === "signup"
                ? "Criar minha conta"
                : "Enviar link de recuperação"}
          </Button>

          {mode === "reset" && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setMode("signin");
                setErrorMessage("");
                setInfoMessage("");
              }}
              className="w-full"
            >
              Voltar para entrar
            </Button>
          )}
        </form>

        <div className="mt-6 flex items-center justify-center gap-2 border-t border-border/70 pt-4 text-xs text-muted-foreground">
          <Lock className="h-3.5 w-3.5 text-primary" />
          <span>Acesso individual com armazenamento privado por conta</span>
        </div>
      </div>
    </div>
  );
}
