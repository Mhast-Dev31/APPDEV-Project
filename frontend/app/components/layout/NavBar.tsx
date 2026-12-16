"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Bell, BookOpen, LogIn, LogOut, Menu, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  clearAuthSession,
  fetchCurrentUser,
  fetchNotifications,
  getStoredToken,
  getStoredUserSnapshot,
  isAdminUser,
  logoutRequest,
  subscribeToAlertsRefresh,
  subscribeToAuth,
  updateStoredUser,
} from "@/lib/api";

const NAV_LINKS: Array<{ href: string; label: string; adminOnly?: boolean }> = [
  { href: "/", label: "Home" },
  { href: "/#catalog", label: "Catalog" },
  { href: "/my-books", label: "My Books" },
  { href: "/manage", label: "Manage", adminOnly: true },
  { href: "/contact", label: "Contact" },
];

export default function NavBar() {
  const user = useSyncExternalStore(
    subscribeToAuth,
    getStoredUserSnapshot,
    () => null
  );
  const [unreadCount, setUnreadCount] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleLinks = NAV_LINKS.filter(
    (item) => !item.adminOnly || isAdminUser(user)
  );

  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId || !getStoredToken()) {
      return;
    }

    let cancelled = false;
    fetchCurrentUser()
      .then((data) => {
        if (!cancelled) {
          updateStoredUser(data.user);
        }
      })
      .catch(() => {
        // Ignore network errors during background role sync
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!user || !getStoredToken()) {
      return;
    }

    let cancelled = false;

    const refreshAlerts = () => {
      if (!getStoredToken()) {
        return;
      }

      fetchNotifications()
        .then((data) => {
          if (!cancelled) {
            setUnreadCount(data.unread_count);
          }
        })
        .catch(() => {
          // Ignore transient polling failures
        });
    };

    refreshAlerts();
    const unsubscribe = subscribeToAlertsRefresh(refreshAlerts);
    const interval = setInterval(refreshAlerts, 25000);

    return () => {
      cancelled = true;
      unsubscribe();
      clearInterval(interval);
    };
  }, [user]);

  async function handleLogout() {
    setLoggingOut(true);
    const token = getStoredToken();
    try {
      if (token) {
        await logoutRequest(token);
      }
    } catch {
      // Clear local session even if the token has already expired on the server
    } finally {
      clearAuthSession();
      setUnreadCount(0);
      setLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 font-semibold tracking-tight text-foreground"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <BookOpen className="size-4" />
          </span>
          <span>OpenLibrary Redesign</span>
        </Link>

        <nav
          className="hidden items-center gap-5 md:flex"
          aria-label="Main navigation"
        >
          {visibleLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}

          {user ? (
            <div className="flex items-center gap-3">
              <Link
                href="/my-books#alerts"
                className={buttonVariants({
                  variant: "ghost",
                  size: "sm",
                  className: "gap-1.5",
                })}
                aria-label="Smart waitlist alerts"
              >
                <Bell className="size-4" />
                {unreadCount > 0 && (
                  <Badge variant="default" className="h-5 px-1.5 text-[11px]">
                    {unreadCount}
                  </Badge>
                )}
              </Link>

              <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <User className="size-4" />
                {user.name}
              </span>

              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                <LogOut className="size-4" />
                {loggingOut ? "Signing out..." : "Sign out"}
              </Button>
            </div>
          ) : (
            <Link
              href="/login"
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              <LogIn className="size-4" />
              Login
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2 md:hidden">
          {user && (
            <Link
              href="/my-books#alerts"
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: "gap-1.5",
              })}
              aria-label="Smart waitlist alerts"
            >
              <Bell className="size-4" />
              {unreadCount > 0 && (
                <Badge variant="default" className="h-4 px-1 text-[10px]">
                  {unreadCount}
                </Badge>
              )}
            </Link>
          )}

          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger
              render={
                <Button variant="outline" size="icon" aria-label="Open menu" />
              }
            >
              <Menu className="size-4" />
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <BookOpen className="size-4" />
                  OpenLibrary Redesign
                </SheetTitle>
              </SheetHeader>
              <Separator />
              <div className="flex flex-col gap-2 px-4">
                {visibleLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-md px-2 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    {item.label}
                  </Link>
                ))}
                <Separator className="my-2" />
                {user ? (
                  <>
                    <div className="flex items-center gap-2 px-2 py-1 text-sm text-muted-foreground">
                      <User className="size-4" />
                      <span>{user.name}</span>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        void handleLogout();
                      }}
                      disabled={loggingOut}
                    >
                      <LogOut className="size-4" />
                      {loggingOut ? "Signing out..." : "Sign out"}
                    </Button>
                  </>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className={buttonVariants({ variant: "default" })}
                  >
                    <LogIn className="size-4" />
                    Login
                  </Link>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
