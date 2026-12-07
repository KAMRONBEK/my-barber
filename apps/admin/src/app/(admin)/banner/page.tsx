"use client";
import Card from "@/components/ui/Card";
import { useAdminCall } from "@/context/AuthContext";
import { api } from "@/lib/api";
import React, { useEffect, useState } from "react";

const field =
  "w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-400 focus:outline-hidden dark:border-gray-800 dark:bg-white/5 dark:text-white";

export default function BannerPage() {
  const call = useAdminCall();
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    call((t) => api.banner(t)).then(
      (b) => {
        setTitle(b.title ?? "");
        setBody(b.body ?? "");
        setActive(b.active ?? false);
        setLoaded(true);
      },
      () => setFailed(true),
    );
  }, [call]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      await call((t) => api.saveBanner(t, { title: title.trim(), body: body.trim(), active }));
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить");
    }
    setBusy(false);
  }

  if (failed) return <p className="text-sm text-error-500">Не удалось загрузить баннер</p>;
  if (!loaded) return <p className="text-sm text-gray-500">Загрузка…</p>;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Баннер</h1>
      <Card>
        <form onSubmit={save} className="flex max-w-xl flex-col gap-4">
          <input className={field} placeholder="Заголовок" value={title} onChange={(e) => { setTitle(e.target.value); setSaved(false); }} />
          <textarea className={field} rows={4} placeholder="Текст" value={body} onChange={(e) => { setBody(e.target.value); setSaved(false); }} />
          <label className="flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" checked={active} onChange={(e) => { setActive(e.target.checked); setSaved(false); }} className="h-5 w-5 accent-gray-900 dark:accent-white" />
            Показывать баннер
          </label>
          {error && <p className="text-sm text-error-500">{error}</p>}
          <div className="flex items-center gap-4">
            <button
              type="submit"
              disabled={busy}
              className="rounded-full bg-brand-500 px-6 py-3 text-sm font-medium text-white disabled:opacity-50 dark:text-gray-900"
            >
              {busy ? "Сохраняем…" : "Сохранить"}
            </button>
            {saved && <span className="text-sm text-success-600">Сохранено</span>}
          </div>
        </form>
      </Card>
    </div>
  );
}
