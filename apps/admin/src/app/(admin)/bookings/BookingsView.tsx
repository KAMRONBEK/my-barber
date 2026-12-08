"use client";
import Badge from "@/components/ui/badge/Badge";
import Card from "@/components/ui/Card";
import { useAdminCall } from "@/context/AuthContext";
import { AdminBooking, api, BookingPage, BookingStatus } from "@/lib/api";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BOOKING_COLOR, BOOKING_LABEL, formatDateTime } from "./statuses";

const PAGE_SIZE = 20;
const DAY_MS = 86_400_000;

type Period = "7d" | "30d" | "next14";

const PERIODS: { key: Period; label: string }[] = [
  { key: "7d", label: "Последние 7 дней" },
  { key: "30d", label: "Последние 30 дней" },
  { key: "next14", label: "Ближайшие 14 дней" },
];

/** The API reads one bounded window, so every view is a period. */
function windowOf(period: Period): { from: string; to: string } {
  const now = Date.now();
  if (period === "next14") return { from: new Date(now).toISOString(), to: new Date(now + 14 * DAY_MS).toISOString() };
  const days = period === "7d" ? 7 : 30;
  return { from: new Date(now - days * DAY_MS).toISOString(), to: new Date(now).toISOString() };
}

const STATUS_FILTERS = Object.keys(BOOKING_LABEL) as BookingStatus[];

const money = (n: number) => `${n.toLocaleString("ru-RU")} сум`;

export default function BookingsView() {
  const call = useAdminCall();
  const router = useRouter();
  const params = useSearchParams();
  const rawPeriod = params.get("period");
  const period: Period = PERIODS.some((p) => p.key === rawPeriod) ? (rawPeriod as Period) : "7d";
  const rawStatus = params.get("status");
  const status = STATUS_FILTERS.includes(rawStatus as BookingStatus) ? (rawStatus as BookingStatus) : undefined;

  const [page, setPage] = useState(0);
  const [data, setData] = useState<BookingPage | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    const { from, to } = windowOf(period);
    call((t) => api.bookings(t, { from, to, status, page, limit: PAGE_SIZE })).then(
      (d) => {
        setFailed(false);
        setData(d);
      },
      () => setFailed(true),
    );
  }, [call, period, status, page]);

  useEffect(load, [load]);

  const go = (next: { period?: Period; status?: BookingStatus | "" }) => {
    const q = new URLSearchParams();
    q.set("period", next.period ?? period);
    const st = next.status === undefined ? status : next.status;
    if (st) q.set("status", st);
    setPage(0);
    setData(null);
    router.replace(`/bookings?${q}`);
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Записи</h1>
      <div className="flex flex-wrap items-center gap-2">
        {PERIODS.map((p) => (
          <button
            key={p.key}
            onClick={() => go({ period: p.key })}
            className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
              period === p.key
                ? "bg-brand-500 text-white dark:text-gray-900"
                : "bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-100 dark:bg-white/5 dark:text-gray-400 dark:ring-gray-800"
            }`}
          >
            {p.label}
          </button>
        ))}
        <select
          value={status ?? ""}
          onChange={(e) => go({ status: e.target.value as BookingStatus | "" })}
          aria-label="Статус"
          className="rounded-full bg-white px-4 py-2 text-sm text-gray-600 ring-1 ring-gray-200 dark:bg-white/5 dark:text-gray-400 dark:ring-gray-800"
        >
          <option value="">Все статусы</option>
          {STATUS_FILTERS.map((s) => (
            <option key={s} value={s}>
              {BOOKING_LABEL[s]}
            </option>
          ))}
        </select>
      </div>

      {failed ? (
        <div className="flex items-center gap-3 text-sm text-error-500">
          Не удалось загрузить записи
          <button onClick={load} className="underline">Повторить</button>
        </div>
      ) : !data ? (
        <p className="text-sm text-gray-500">Загрузка…</p>
      ) : data.bookings.length === 0 ? (
        <p className="text-sm text-gray-500">За этот период записей нет</p>
      ) : (
        <>
          <p className="text-sm text-gray-500">Найдено: {data.total}</p>
          <Card className="!p-2">
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {data.bookings.map((b) => (
                <BookingRow key={b.id} booking={b} />
              ))}
            </ul>
          </Card>
        </>
      )}

      {data && pages > 1 && (
        <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
          <button
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
            className="rounded-full px-4 py-2 ring-1 ring-gray-200 disabled:opacity-40 dark:ring-gray-800"
          >
            Назад
          </button>
          <span>{page + 1} из {pages}</span>
          <button
            disabled={page + 1 >= pages}
            onClick={() => setPage(page + 1)}
            className="rounded-full px-4 py-2 ring-1 ring-gray-200 disabled:opacity-40 dark:ring-gray-800"
          >
            Вперёд
          </button>
        </div>
      )}
    </div>
  );
}

function BookingRow({ booking: b }: { booking: AdminBooking }) {
  const client = b.client.name ?? "Клиент удалён";
  return (
    <li className="flex items-center gap-4 px-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-gray-900 dark:text-white">{formatDateTime(b.timestamp)}</span>
        <span className="block truncate text-sm text-gray-500">
          {client}
          {b.client.guest ? " (без аккаунта)" : ""} → {b.barber.name ?? "барбер удалён"}
          {b.serviceTotal ? ` · ${money(b.serviceTotal)}` : ""}
        </span>
      </span>
      <Badge color={BOOKING_COLOR[b.status]} size="sm">{BOOKING_LABEL[b.status]}</Badge>
    </li>
  );
}
