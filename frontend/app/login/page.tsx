"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  LogIn,
  UserPlus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  clearAuthSession,
  getStoredToken,
  getStoredUserSnapshot,
  isAdminUser,
  loginRequest,
  logoutRequest,
  registerRequest,
  saveAuthSession,
  subscribeToAuth,
} from "@/lib/api";

type AuthMode = "login" | "register";

export default function LoginPage() {
  const router = useRouter();
  const currentUser = useSyncExternalStore(
    subscribeToAuth,
    getStoredUserSnapshot,
    () => null
  );

  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setStatus(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);

    if (!email.trim() || !password) {
      setStatus({ type: "error", text: "Please fill in all required fields." });
      return;
    }

    if (mode === "register") {
      if (!name.trim()) {
        setStatus({ type: "error", text: "Please enter your full name." });
        return;
      }
      if (password.length < 8) {
        setStatus({
          type: "error",
          text: "Password must be at least 8 characters.",
        });
        return;
      }
      if (password !== passwordConfirmation) {
        setStatus({
          type: "error",
          text: "Password confirmation does not match.",
        });
        return;
      }
    }

    setSubmitting(true);

    try {
      if (mode === "register") {
        await registerRequest({
          name: name.trim(),
          email: email.trim(),
          password,
          password_confirmation: passwordConfirmation,
        });
        const loginData = await loginRequest(email.trim(), password);
        saveAuthSession(loginData.access_token, loginData.user);
        setStatus({
          type: "success",
          text: `Welcome, ${loginData.user.name}! Your account has been created.`,
        });
        router.push("/");
        return;
      }

      const data = await loginRequest(email.trim(), password);
      saveAuthSession(data.access_token, data.user);
      setStatus({
        type: "success",
        text: `Signed in as ${data.user.name}.`,
      });
      router.push("/");
    } catch (error) {
      const text =
        error instanceof Error ? error.message : "Authentication failed.";
      setStatus({ type: "error", text });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    setSubmitting(true);
    const token = getStoredToken();
    try {
      if (token) {
        await logoutRequest(token);
      }
    } catch {
      // Clear local session regardless of server token expiry
    } finally {
      clearAuthSession();
      setStatus({ type: "success", text: "Signed out successfully." });
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold tracking-tight text-foreground"
          >
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <BookOpen className="size-4" />
            </span>
            <span className="text-lg">OpenLibrary Redesign</span>
          </Link>
          <Badge variant="outline">Patron & Librarian Access</Badge>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">
              {currentUser
                ? "Active Session"
                : mode === "login"
                  ? "Welcome Back"
                  : "Create an Account"}
            </CardTitle>
            <CardDescription>
              {currentUser
                ? "You are currently authenticated with the Laravel Sanctum API."
                : mode === "login"
                  ? "Sign in with your account to borrow books and manage your reading log."
                  : "Register a new patron account to save reading lists and borrow requests."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {currentUser ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2 rounded-lg border bg-muted/40 p-4 text-sm">
                  <div>
                    <p className="font-medium">{currentUser.name}</p>
                    <p className="text-muted-foreground">{currentUser.email}</p>
                  </div>
                  <Badge variant={isAdminUser(currentUser) ? "default" : "secondary"}>
                    {isAdminUser(currentUser) ? "Administrator" : "Patron"}
                  </Badge>
                </div>

                <div className="flex gap-2">
                  <Link
                    href="/"
                    className={buttonVariants({
                      variant: "default",
                      className: "flex-1",
                    })}
                  >
                    Go to Catalog
                  </Link>
                  {isAdminUser(currentUser) && (
                    <Link
                      href="/manage"
                      className={buttonVariants({ variant: "outline" })}
                    >
                      Manage
                    </Link>
                  )}
                  <Button
                    variant="outline"
                    onClick={handleSignOut}
                    disabled={submitting}
                  >
                    {submitting ? "Signing out..." : "Sign out"}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-1">
                  <Button
                    type="button"
                    variant={mode === "login" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => switchMode("login")}
                  >
                    <LogIn className="size-3.5" />
                    Sign In
                  </Button>
                  <Button
                    type="button"
                    variant={mode === "register" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => switchMode("register")}
                  >
                    <UserPlus className="size-3.5" />
                    Register
                  </Button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === "register" && (
                    <div className="space-y-2">
                      <Label htmlFor="name">Full Name</Label>
                      <Input
                        id="name"
                        type="text"
                        autoComplete="name"
                        placeholder="Juan Dela Cruz"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        required
                      />
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="email">Email Address</Label>
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="reader@example.com"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      type="password"
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      placeholder={
                        mode === "register"
                          ? "At least 8 characters"
                          : "Enter your password"
                      }
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                    />
                  </div>

                  {mode === "register" && (
                    <div className="space-y-2">
                      <Label htmlFor="password_confirmation">
                        Confirm Password
                      </Label>
                      <Input
                        id="password_confirmation"
                        type="password"
                        autoComplete="new-password"
                        placeholder="Re-enter your password"
                        value={passwordConfirmation}
                        onChange={(event) =>
                          setPasswordConfirmation(event.target.value)
                        }
                        required
                      />
                    </div>
                  )}

                  {status && (
                    <div
                      role="status"
                      className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${status.type === "error"
                        ? "border-destructive/40 bg-destructive/10 text-destructive"
                        : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        }`}
                    >
                      {status.type === "error" ? (
                        <AlertCircle className="mt-0.5 size-4 shrink-0" />
                      ) : (
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                      )}
                      <span>{status.text}</span>
                    </div>
                  )}

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={submitting}
                  >
                    {submitting
                      ? mode === "login"
                        ? "Signing in..."
                        : "Creating account..."
                      : mode === "login"
                        ? "Login"
                        : "Create Account"}
                  </Button>

                  <p className="text-center text-sm text-muted-foreground">
                    {mode === "register" ? (
                      <>
                        Already have an account?{" "}
                        <button
                          type="button"
                          onClick={() => switchMode("login")}
                          className="font-medium text-primary underline-offset-4 hover:underline"
                        >
                          Login here
                        </button>
                      </>
                    ) : (
                      <>
                        Don&apos;t have an account?{" "}
                        <button
                          type="button"
                          onClick={() => switchMode("register")}
                          className="font-medium text-primary underline-offset-4 hover:underline"
                        >
                          Register here
                        </button>
                      </>
                    )}
                  </p>
                </form>
              </>
            )}
          </CardContent>

          <Separator />
          <CardFooter className="flex-col gap-2 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              Back to Home
            </Link>
            <p className="text-xs text-muted-foreground">
              CS Open Library System Project 2026
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
