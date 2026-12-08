"use client";
import Card from "@/components/ui/Card";
import { useAdminCall } from "@/context/AuthContext";
import { ApiError, Audience, Broadcast, BroadcastText, api } from "@/lib/api";
import { useCallback, useEffect, useState } from "react";

const MAX_TITLE = 65;
const MAX_BODY = 240;

const AUDIENCES: { key: Audience; label: string }[] = [
  { key: "barbers", label: "Барберам" },
  { key: "clients", label: "Клиентам" },
  { key: "all", label: "Всем" },
];
const AUDIENCE_LABEL: Record<Audience, string> = { barbers: "Барберам", clients: "Клиентам", all: "Всем" };

const EMPTY: BroadcastText = { title: "", body: "" };
const filled = (t: BroadcastText) => t.title.trim() !== "" && t.body.trim() !== "";
const started = (t: BroadcastText) => t.title.trim() !== "" || t.body.trim() !== "";

const when = (iso: string) =>
  new Date(iso).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const people = (n: number) => `${n} чел.`;

export default function BroadcastView() {
  const call = useAdminCall();
  const [audience, setAudience] = useState<Audience>("all");
  const [ru, setRu] = useState<BroadcastText>(EMPTY);
  const [uz, setUz] = useState<BroadcastText>(EMPTY);
  const [counted, setCounted] = useState<{ audience: Audience; recipients: number; devices: number } | null>(null);
  const [history, setHistory] = useState<Broadcast[] | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Broadcast | null>(null);

  const loadHistory = useCallback(() => {
    call((t) => api.broadcasts(t)).then(setHistory, () => setHistory([]));
  }, [call]);

  useEffect(loadHistory, [loadHistory]);

  useEffect(() => {
    call((t) => api.broadcastAudience(t, audience)).then(
      (r) => setCounted({ audience, ...r }),
      () => {},
    );
  }, [call, audience]);
  // An answer for another group is not an answer for this one.
  const reach = counted?.audience === audience ? counted : null;

  // A half-written language would be refused; say so before sending.
  const halfWritten = (started(ru) && !filled(ru)) || (started(uz) && !filled(uz));
  const canSend = (filled(ru) || filled(uz)) && !halfWritten && reach !== null && reach.recipients > 0;

  async function send() {
    setBusy(true);
    setError("");
    try {
      const sent = await call((t) =>
        api.sendBroadcast(t, {
          audience,
          ...(filled(ru) ? { ru: { title: ru.title.trim(), body: ru.body.trim() } } : {}),
          ...(filled(uz) ? { uz: { title: uz.title.trim(), body: uz.body.trim() } } : {}),
        }),
      );
      setDone(sent);
      setRu(EMPTY);
      setUz(EMPTY);
      setConfirming(false);
      loadHistory();
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 409
          ? "Такое сообщение только что отправлено этим же людям"
          : e instanceof Error
            ? e.message
            : "Не удалось отправить",
      );
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Рассылка</h1>

      <Card className="flex flex-col gap-5">
        <div>
          <p className="mb-2 text-sm text-gray-500">Кому</p>
          <div className="flex flex-wrap gap-2">
            {AUDIENCES.map((a) => (
              <button
                key={a.key}
                onClick={() => {
                  setAudience(a.key);
                  setConfirming(false);
                }}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  audience === a.key
                    ? "bg-brand-500 text-white dark:text-gray-900"
                    : "bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-100 dark:bg-white/5 dark:text-gray-400 dark:ring-gray-800"
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-gray-500">
            {reach
              ? `Получат: ${people(reach.recipients)}, push придёт на ${reach.devices} устройств. Барберы без одобрения и заблокированные клиенты не получат.`
              : "Считаем получателей…"}
          </p>
        </div>

        <TextFields label="Русский" value={ru} onChange={setRu} />
        <TextFields label="Узбекский" value={uz} onChange={setUz} />
        <p className="text-sm text-gray-500">
          Хватит одного языка: людям с другим языком придёт он же. Сообщение попадёт и в их уведомления в приложении.
        </p>

        {halfWritten && <p className="text-sm text-warning-600">В языке, который начали писать, нужны и заголовок, и текст.</p>}
        {error && <p className="text-sm text-error-500">{error}</p>}
        {done && (
          <p className="text-sm text-success-600">
            Отправлено: {people(done.recipients)}, push принят на {done.accepted} устройств
            {done.rejected > 0 ? `, не принят на ${done.rejected}` : ""}.
          </p>
        )}

        {!confirming ? (
          <div>
            <button
              disabled={!canSend}
              onClick={() => {
                setDone(null);
                setConfirming(true);
              }}
              className="rounded-full bg-brand-500 px-6 py-3 text-sm font-medium text-white disabled:opacity-40 dark:text-gray-900"
            >
              Отправить…
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-2xl bg-gray-50 p-4 dark:bg-white/5">
            <p className="text-sm text-gray-700 dark:text-gray-300">
              Отправить сообщение «{AUDIENCE_LABEL[audience]}»: {reach ? people(reach.recipients) : ""} Отозвать его после отправки нельзя.
            </p>
            <div className="flex gap-2">
              <button
                disabled={busy}
                onClick={send}
                className="rounded-full bg-brand-500 px-5 py-3 text-sm font-medium text-white disabled:opacity-50 dark:text-gray-900"
              >
                Отправить сейчас
              </button>
              <button
                disabled={busy}
                onClick={() => setConfirming(false)}
                className="rounded-full px-5 py-3 text-sm font-medium text-gray-700 ring-1 ring-gray-300 dark:text-gray-300 dark:ring-gray-700"
              >
                Отмена
              </button>
            </div>
          </div>
        )}
      </Card>

      <div>
        <h2 className="mb-3 text-lg font-semibold text-gray-900 dark:text-white">Отправленные</h2>
        {!history ? (
          <p className="text-sm text-gray-500">Загрузка…</p>
        ) : history.length === 0 ? (
          <p className="text-sm text-gray-500">Рассылок пока не было</p>
        ) : (
          <Card className="!p-2">
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {history.map((b) => (
                <li key={b.id} className="px-4 py-3">
                  <p className="truncate font-medium text-gray-900 dark:text-white">{(b.ru ?? b.uz)?.title}</p>
                  <p className="truncate text-sm text-gray-500">{(b.ru ?? b.uz)?.body}</p>
                  <p className="mt-1 text-xs text-gray-500">
                    {when(b.createdAt)} · {AUDIENCE_LABEL[b.audience]} · {b.recipients} чел., push принят {b.accepted} из {b.devices}
                    {b.createdBy ? ` · ${b.createdBy.replace(/^admin:/, "")}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}

function TextFields({
  label,
  value,
  onChange,
}: {
  label: string;
  value: BroadcastText;
  onChange: (v: BroadcastText) => void;
}) {
  const box =
    "w-full rounded-2xl border border-gray-200 bg-white p-4 text-sm text-gray-900 focus:border-gray-400 focus:outline-hidden dark:border-gray-800 dark:bg-white/5 dark:text-white";
  return (
    <div>
      <p className="mb-2 text-sm text-gray-500">{label}</p>
      <input
        value={value.title}
        onChange={(e) => onChange({ ...value, title: e.target.value })}
        maxLength={MAX_TITLE}
        placeholder="Заголовок"
        aria-label={`${label}: заголовок`}
        className={box}
      />
      <textarea
        value={value.body}
        onChange={(e) => onChange({ ...value, body: e.target.value })}
        maxLength={MAX_BODY}
        rows={3}
        placeholder="Текст"
        aria-label={`${label}: текст`}
        className={`${box} mt-2`}
      />
      <p className="mt-1 text-right text-xs text-gray-500">
        {value.title.length}/{MAX_TITLE} · {value.body.length}/{MAX_BODY}
      </p>
    </div>
  );
}
