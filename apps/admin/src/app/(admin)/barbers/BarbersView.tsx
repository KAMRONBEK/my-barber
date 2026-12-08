"use client";
import Badge from "@/components/ui/badge/Badge";
import Card from "@/components/ui/Card";
import { Modal } from "@/components/ui/modal";
import { useAdminCall } from "@/context/AuthContext";
import { AdminBarber, ApprovalStatus, api, BarberPage } from "@/lib/api";
import { useRouter, useSearchParams } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";

const PAGE_SIZE = 20;

const STATUS_LABEL: Record<ApprovalStatus, string> = {
  pending: "Ждёт одобрения",
  approved: "Одобрен",
  rejected: "Отклонён",
  suspended: "Заблокирован",
};
const STATUS_COLOR = {
  pending: "warning",
  approved: "success",
  rejected: "error",
  suspended: "dark",
} as const;

const FILTERS: { key: ApprovalStatus | "all"; label: string }[] = [
  { key: "all", label: "Все" },
  { key: "pending", label: "Ждут" },
  { key: "approved", label: "Одобрены" },
  { key: "rejected", label: "Отклонены" },
  { key: "suspended", label: "Заблокированы" },
];

// Same moves the API allows.
const MOVES: Record<ApprovalStatus, Exclude<ApprovalStatus, "pending">[]> = {
  pending: ["approved", "rejected", "suspended"],
  approved: ["rejected", "suspended"],
  rejected: ["approved", "suspended"],
  suspended: ["approved", "rejected"],
};
const MOVE_LABEL = { approved: "Одобрить", rejected: "Отклонить", suspended: "Заблокировать" };

/** "kamronbek, 8 дек. 2026": who made the last decision and when. */
function decisionNote(barber: AdminBarber): string | undefined {
  if (!barber.approvalDecidedBy) return undefined;
  const who = barber.approvalDecidedBy.replace(/^admin:/, "");
  const date = barber.approvalDecidedAt ? new Date(barber.approvalDecidedAt) : null;
  const when =
    date && !Number.isNaN(date.getTime())
      ? date.toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" })
      : undefined;
  return when ? `${who}, ${when}` : who;
}

const fullName = (b: AdminBarber) => `${b.firstName} ${b.lastName}`.trim();
const statusOf = (b: AdminBarber): ApprovalStatus => b.approvalStatus ?? "approved";

export default function BarbersView() {
  const call = useAdminCall();
  const router = useRouter();
  const params = useSearchParams();
  const raw = params.get("status");
  const filter: ApprovalStatus | "all" = FILTERS.some((f) => f.key === raw) ? (raw as ApprovalStatus) : "all";

  const [page, setPage] = useState(0);
  const [data, setData] = useState<BarberPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<AdminBarber | null>(null);

  const load = useCallback(() => {
    call((t) =>
      api.barbers(t, { status: filter === "all" ? undefined : filter, page, limit: PAGE_SIZE }),
    ).then(
      (d) => {
        setFailed(false);
        setData(d);
      },
      () => setFailed(true),
    );
  }, [call, filter, page]);

  useEffect(load, [load]);

  const pick = (key: string) => {
    setPage(0);
    setData(null);
    router.replace(key === "all" ? "/barbers" : `/barbers?status=${key}`);
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Барберы</h1>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => pick(f.key)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
              filter === f.key
                ? "bg-brand-500 text-white dark:text-gray-900"
                : "bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-100 dark:bg-white/5 dark:text-gray-400 dark:ring-gray-800"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {failed ? (
        <div className="flex items-center gap-3 text-sm text-error-500">
          Не удалось загрузить список
          <button onClick={load} className="underline">Повторить</button>
        </div>
      ) : !data ? (
        <p className="text-sm text-gray-500">Загрузка…</p>
      ) : data.barbers.length === 0 ? (
        <p className="text-sm text-gray-500">Здесь пока никого нет</p>
      ) : (
        <Card className="!p-2">
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {data.barbers.map((b) => (
              <li key={b.id}>
                <button
                  onClick={() => setOpen(b)}
                  className="flex w-full items-center gap-4 rounded-2xl px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-white/5"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gray-100 text-sm font-semibold text-gray-700 dark:bg-white/10 dark:text-gray-200">
                    {(b.firstName[0] ?? "") + (b.lastName[0] ?? "")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-gray-900 dark:text-white">{fullName(b)}</span>
                    <span className="block truncate text-sm text-gray-500">{b.phone}</span>
                  </span>
                  <Badge color={STATUS_COLOR[statusOf(b)]} size="sm">{STATUS_LABEL[statusOf(b)]}</Badge>
                </button>
              </li>
            ))}
          </ul>
        </Card>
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

      {open && (
        <BarberModal
          barber={open}
          onClose={() => setOpen(null)}
          onChanged={() => {
            setOpen(null);
            load();
          }}
        />
      )}
    </div>
  );
}

function BarberModal({
  barber,
  onClose,
  onChanged,
}: {
  barber: AdminBarber;
  onClose: () => void;
  onChanged: () => void;
}) {
  const call = useAdminCall();
  const status = statusOf(barber);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function move(to: Exclude<ApprovalStatus, "pending">) {
    setBusy(true);
    setError("");
    try {
      await call((t) => api.setApproval(t, barber.id, to, message.trim() || undefined));
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить");
      setBusy(false);
    }
  }

  const rows: [string, string | undefined][] = [
    ["Телефон", barber.phone],
    ["Должность", barber.title],
    ["График", barber.workingHours],
    ["Стаж, лет", barber.experienceYears?.toString()],
    ["Услуг", barber.services?.length.toString()],
    ["Фото работ", barber.images.length.toString()],
    ["Рейтинг", barber.ratingCount ? `${barber.ratingAverage?.toFixed(1)} (${barber.ratingCount})` : undefined],
    ["Решение", decisionNote(barber)],
  ];

  return (
    <Modal isOpen onClose={onClose} className="mx-4 w-full max-w-lg p-6 md:p-8">
      <h2 className="pr-12 text-xl font-bold tracking-tight text-gray-900 dark:text-white">{fullName(barber)}</h2>
      <div className="mt-2">
        <Badge color={STATUS_COLOR[status]} size="sm">{STATUS_LABEL[status]}</Badge>
      </div>
      <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <React.Fragment key={k}>
            <dt className="text-gray-500">{k}</dt>
            <dd className="text-gray-900 dark:text-white">{v}</dd>
          </React.Fragment>
        ))}
      </dl>
      {barber.bio && <p className="mt-4 text-sm text-gray-600 dark:text-gray-400">{barber.bio}</p>}

      <label className="mt-6 block text-sm text-gray-500">Сообщение барберу (необязательно)</label>
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={3}
        className="mt-2 w-full rounded-2xl border border-gray-200 bg-white p-4 text-sm text-gray-900 focus:border-gray-400 focus:outline-hidden dark:border-gray-800 dark:bg-white/5 dark:text-white"
      />
      {error && <p className="mt-2 text-sm text-error-500">{error}</p>}
      <div className="mt-5 flex flex-wrap gap-2">
        {MOVES[status].map((to) => (
          <button
            key={to}
            disabled={busy}
            onClick={() => move(to)}
            className={`rounded-full px-5 py-3 text-sm font-medium disabled:opacity-50 ${
              to === "approved"
                ? "bg-brand-500 text-white dark:text-gray-900"
                : to === "suspended"
                  ? "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500"
                  : "ring-1 ring-gray-300 text-gray-700 dark:ring-gray-700 dark:text-gray-300"
            }`}
          >
            {MOVE_LABEL[to]}
          </button>
        ))}
      </div>
    </Modal>
  );
}
