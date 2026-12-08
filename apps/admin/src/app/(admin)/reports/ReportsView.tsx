"use client";
import Badge from "@/components/ui/badge/Badge";
import Card from "@/components/ui/Card";
import { Modal } from "@/components/ui/modal";
import { useAdminCall } from "@/context/AuthContext";
import { AdminReport, api, ReportPage, ReportStatus } from "@/lib/api";
import { useRouter, useSearchParams } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";

const PAGE_SIZE = 20;

const STATUS_LABEL: Record<ReportStatus, string> = {
  submitted: "Новая",
  in_review: "В работе",
  resolved: "Решена",
  dismissed: "Отклонена",
};
const STATUS_COLOR = {
  submitted: "warning",
  in_review: "info",
  resolved: "success",
  dismissed: "dark",
} as const;

const FILTERS: { key: ReportStatus | "all"; label: string }[] = [
  { key: "all", label: "Все" },
  { key: "submitted", label: "Новые" },
  { key: "in_review", label: "В работе" },
  { key: "resolved", label: "Решены" },
  { key: "dismissed", label: "Отклонены" },
];

// Any status can be set from any other, so a closed report can be reopened.
const MOVE_LABEL: Record<ReportStatus, string> = {
  submitted: "Вернуть в новые",
  in_review: "Взять в работу",
  resolved: "Решена",
  dismissed: "Отклонить жалобу",
};

const TARGET_LABEL = { barber: "Барбер", client: "Клиент", booking: "Запись", review: "Отзыв" };
const ROLE_LABEL: Record<string, string> = { barber: "барбер", client: "клиент" };

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("ru-RU", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** A booking is named by its time; a person by their name; a review only by its id. */
function targetName(r: AdminReport): string {
  const { type, label, id } = r.target;
  if (type === "booking" && label) return formatDate(label);
  return label ?? `№ ${id.slice(0, 8)}`;
}

const reporterName = (r: AdminReport) =>
  `${r.reporter.name ?? `№ ${r.reporter.id.slice(0, 8)}`} (${ROLE_LABEL[r.reporter.type] ?? r.reporter.type})`;

export default function ReportsView() {
  const call = useAdminCall();
  const router = useRouter();
  const params = useSearchParams();
  const raw = params.get("status");
  const filter: ReportStatus | "all" = FILTERS.some((f) => f.key === raw) ? (raw as ReportStatus) : "all";

  const [page, setPage] = useState(0);
  const [data, setData] = useState<ReportPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<AdminReport | null>(null);

  const load = useCallback(() => {
    call((t) =>
      api.reports(t, { status: filter === "all" ? undefined : filter, page, limit: PAGE_SIZE }),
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
    router.replace(key === "all" ? "/reports" : `/reports?status=${key}`);
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Жалобы</h1>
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
          Не удалось загрузить жалобы
          <button onClick={load} className="underline">Повторить</button>
        </div>
      ) : !data ? (
        <p className="text-sm text-gray-500">Загрузка…</p>
      ) : data.reports.length === 0 ? (
        <p className="text-sm text-gray-500">Жалоб пока нет</p>
      ) : (
        <Card className="!p-2">
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {data.reports.map((r) => (
              <li key={r.id}>
                <button
                  onClick={() => setOpen(r)}
                  className="flex w-full items-center gap-4 rounded-2xl px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-white/5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-gray-900 dark:text-white">{r.reason}</span>
                    <span className="block truncate text-sm text-gray-500">
                      {TARGET_LABEL[r.target.type]}: {targetName(r)} · {formatDate(r.createdAt)}
                    </span>
                  </span>
                  <Badge color={STATUS_COLOR[r.status]} size="sm">{STATUS_LABEL[r.status]}</Badge>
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
        <ReportModal
          report={open}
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

function ReportModal({
  report,
  onClose,
  onChanged,
}: {
  report: AdminReport;
  onClose: () => void;
  onChanged: () => void;
}) {
  const call = useAdminCall();
  const [note, setNote] = useState(report.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function move(to: ReportStatus) {
    setBusy(true);
    setError("");
    try {
      await call((t) => api.updateReport(t, report.id, to, note.trim() || undefined));
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить");
      setBusy(false);
    }
  }

  const rows: [string, string | undefined][] = [
    ["Причина", report.reason],
    ["Кто жалуется", reporterName(report)],
    [TARGET_LABEL[report.target.type], targetName(report)],
    ["Отправлена", formatDate(report.createdAt)],
    [
      "Обработал",
      report.handledBy
        ? `${report.handledBy.replace(/^admin:/, "")}${report.handledAt ? `, ${formatDate(report.handledAt)}` : ""}`
        : undefined,
    ],
  ];
  const moves = (Object.keys(MOVE_LABEL) as ReportStatus[]).filter((s) => s !== report.status);

  return (
    <Modal isOpen onClose={onClose} className="mx-4 w-full max-w-lg p-6 md:p-8">
      <h2 className="pr-12 text-xl font-bold tracking-tight text-gray-900 dark:text-white">Жалоба</h2>
      <div className="mt-2">
        <Badge color={STATUS_COLOR[report.status]} size="sm">{STATUS_LABEL[report.status]}</Badge>
      </div>
      <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <React.Fragment key={k}>
            <dt className="text-gray-500">{k}</dt>
            <dd className="text-gray-900 dark:text-white">{v}</dd>
          </React.Fragment>
        ))}
      </dl>
      {report.description && (
        <p className="mt-4 whitespace-pre-wrap rounded-2xl bg-gray-50 p-4 text-sm text-gray-700 dark:bg-white/5 dark:text-gray-300">
          {report.description}
        </p>
      )}
      {report.attachments.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {report.attachments.map((src) => (
            <a key={src} href={src} target="_blank" rel="noreferrer noopener">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="h-20 w-20 rounded-xl object-cover" />
            </a>
          ))}
        </div>
      )}

      <label className="mt-6 block text-sm text-gray-500">Заметка (видна только админам)</label>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={1000}
        rows={3}
        className="mt-2 w-full rounded-2xl border border-gray-200 bg-white p-4 text-sm text-gray-900 focus:border-gray-400 focus:outline-hidden dark:border-gray-800 dark:bg-white/5 dark:text-white"
      />
      {error && <p className="mt-2 text-sm text-error-500">{error}</p>}
      <div className="mt-5 flex flex-wrap gap-2">
        {moves.map((to) => (
          <button
            key={to}
            disabled={busy}
            onClick={() => move(to)}
            className={`rounded-full px-5 py-3 text-sm font-medium disabled:opacity-50 ${
              to === "resolved"
                ? "bg-brand-500 text-white dark:text-gray-900"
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
