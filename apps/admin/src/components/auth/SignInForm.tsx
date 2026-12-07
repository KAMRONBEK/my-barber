"use client";
import { useAuth } from "@/context/AuthContext";
import { Wordmark } from "@/layout/AppSidebar";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";

const field =
  "h-12 w-full rounded-full border border-gray-200 bg-white px-5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-400 focus:outline-hidden dark:border-gray-800 dark:bg-white/5 dark:text-white";

export default function SignInForm() {
  const { session, signIn } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (session) router.replace("/");
  }, [session, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !username.trim() || !password) return;
    setBusy(true);
    setError("");
    try {
      await signIn(username, password);
    } catch (err) {
      setError(
        err instanceof Error && err.message === "This account is not an administrator"
          ? "У этого аккаунта нет доступа к админке"
          : err instanceof Error && err.message === "No connection to the server"
            ? "Нет связи с сервером"
            : "Неверный логин или пароль",
      );
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-theme-md dark:bg-gray-800/60"
    >
      <div className="mb-8">
        <Wordmark />
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">Вход для администратора</p>
      </div>
      <div className="flex flex-col gap-3">
        <input
          className={field}
          placeholder="Логин"
          autoComplete="username"
          autoCapitalize="none"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <input
          className={field}
          type="password"
          placeholder="Пароль"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      {error && <p className="mt-3 text-sm text-error-500">{error}</p>}
      <button
        type="submit"
        disabled={busy || !username.trim() || !password}
        className="mt-6 h-12 w-full rounded-full bg-brand-500 text-sm font-medium text-white disabled:opacity-50 dark:text-gray-900"
      >
        {busy ? "Входим…" : "Войти"}
      </button>
    </form>
  );
}
