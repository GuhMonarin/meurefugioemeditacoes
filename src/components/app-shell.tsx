import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  BookOpen,
  ClipboardCheck,
  Feather,
  Home,
  LogIn,
  LogOut,
  Menu,
  Mic2,
  Moon,
  Plus,
  Star,
  Sun,
  User as UserIcon,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getUserDisplayName, useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/integrations/supabase/client";

function BrandMark() {
  return (
    <span
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs"
      aria-hidden="true"
    >
      <BookOpen className="h-[18px] w-[18px]" strokeWidth={2.1} />
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const { user, loading } = useAuth();
  const { isDark, mounted: themeMounted, toggleTheme } = useTheme();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        toast.error("Não foi possível sair agora. Tente novamente.");
      } else {
        toast.success("Você saiu da sua conta.");
      }
    } finally {
      setSigningOut(false);
    }
  }

  const displayName = getUserDisplayName(user);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Mobile top bar */}
      <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur-xs md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted"
          aria-label="Abrir menu de navegação"
          aria-expanded={mobileOpen}
        >
          <Menu className="h-5 w-5" />
        </button>

        <Link to="/" className="flex items-center gap-2">
          <BrandMark />
          <span className="font-serif text-base font-semibold tracking-tight text-foreground">
            Meu Refúgio
          </span>
        </Link>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted"
            aria-label={isDark ? "Ativar modo claro" : "Ativar modo escuro"}
            title={isDark ? "Modo claro" : "Modo escuro"}
          >
            {themeMounted && isDark ? (
              <Sun className="h-[18px] w-[18px]" />
            ) : (
              <Moon className="h-[18px] w-[18px]" />
            )}
          </button>

          <Link
            to="/escrever"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary/90"
            aria-label="Escrever novo texto"
          >
            <Plus className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <button
          type="button"
          aria-label="Fechar menu de navegação"
          onClick={() => setMobileOpen(false)}
          className="no-print fixed inset-0 z-25 bg-foreground/25 backdrop-blur-[1px] md:hidden"
        />
      )}

      {/* Fixed Sidebar */}
      <aside
        className="app-sidebar no-print"
        data-open={mobileOpen ? "true" : "false"}
        aria-label="Navegação principal"
      >
        <div className="flex items-center justify-between px-5 pt-6 pb-5">
          <Link to="/" className="flex items-center gap-3">
            <BrandMark />
            <div className="min-w-0">
              <p className="font-serif text-[17px] leading-tight font-semibold tracking-tight text-foreground">
                Meu Refúgio
              </p>
              <p className="text-[11px] tracking-wide text-muted-foreground">
                Palavra &amp; Sermões
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted md:hidden"
            aria-label="Fechar menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 pb-4">
          <Button asChild className="w-full justify-center gap-2 rounded-xl shadow-xs">
            <Link to="/escrever">
              <Feather className="h-4 w-4" />
              Escrever texto
            </Link>
          </Button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Seções">
          <Link to="/" activeOptions={{ exact: true }} className="nav-link">
            <Home className="h-[18px] w-[18px] shrink-0" />
            <span>Início</span>
          </Link>
          <Link to="/meditacoes" className="nav-link">
            <BookOpen className="h-[18px] w-[18px] shrink-0" />
            <span>Meditações</span>
          </Link>
          <Link to="/sermoes" className="nav-link">
            <Mic2 className="h-[18px] w-[18px] shrink-0" />
            <span>Sermões</span>
          </Link>
          <Link to="/favoritos" className="nav-link">
            <Star className="h-[18px] w-[18px] shrink-0" />
            <span>Favoritos</span>
          </Link>
          <Link to="/cerimonias" className="nav-link">
            <ClipboardCheck className="h-[18px] w-[18px] shrink-0" />
            <span>Cerimônias</span>
          </Link>
        </nav>

        {/* Theme Switch */}
        <div className="px-4 pb-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-border bg-muted/50 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            aria-label={isDark ? "Mudar para modo claro" : "Mudar para modo escuro"}
          >
            <span className="inline-flex items-center gap-2">
              {themeMounted && isDark ? (
                <Sun className="h-4 w-4 text-gold" />
              ) : (
                <Moon className="h-4 w-4 text-primary" />
              )}
              {themeMounted && isDark ? "Modo claro" : "Modo escuro"}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {themeMounted && isDark ? "Noite" : "Dia"}
            </span>
          </button>
        </div>

        <div className="border-t border-border p-4">
          {loading ? (
            <div className="h-14 animate-pulse rounded-xl bg-muted" />
          ) : user ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 rounded-xl bg-muted/60 px-3 py-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                  <UserIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleSignOut}
                disabled={signingOut}
                className="w-full justify-start gap-2 text-muted-foreground hover:text-foreground"
              >
                <LogOut className="h-4 w-4" />
                {signingOut ? "Saindo..." : "Sair da conta"}
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="px-1 text-xs leading-relaxed text-muted-foreground">
                Entre para guardar suas meditações e sermões em um espaço privado.
              </p>
              <Button asChild variant="outline" size="sm" className="w-full justify-center gap-2">
                <Link to="/entrar">
                  <LogIn className="h-4 w-4" />
                  Entrar ou criar conta
                </Link>
              </Button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="app-content min-h-screen">{children}</main>
    </div>
  );
}
