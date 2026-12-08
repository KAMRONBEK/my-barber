"use client";
import Badge from "@/components/ui/badge/Badge";
import Card from "@/components/ui/Card";
import { Modal } from "@/components/ui/modal";
import { useAdminCall } from "@/context/AuthContext";
import { AdminBooking, AdminClient, api, ClientPage } from "@/lib/api";
import React, { useCallback, useEffect, useState } from "react";
import { BOOKING_COLOR, BOOKING_LABEL, formatDateTime } from "../bookings/statuses";

const PAGE_SIZE = 20;

const fullName = (c: AdminClient) => `${c.firstName} ${c.lastName}`.trim() || c.username;

export default function ClientsView() {
  const call = useAdminCall();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<ClientPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<AdminClient | null>(null);

  // Search runs a moment after the last key, not on every one.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQ((prev) => {
        if (prev === text.trim()) return prev;
        setPage(0);
        setData(null);
        return text.trim();
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [text]);

  const load = useCallback(() => {
    call((t) => api.clients(t, { q: q || undefined, page, limit: PAGE_SIZE })).then(
      (d) => {
        setFailed(false);
        setData(d);
      },
      () => setFailed(true),
    );
  }, [call, q, page]);

  useEffect(load, [load]);

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Клиенты</h1>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Имя, телефон или логин"
        aria-label="Поиск клиента"
        className="w-full max-w-md rounded-full border border-gray-200 bg-white px-5 py-3 text-sm text-gray-900 focus:border-gray-400 focus:outline-hidden dark:border-gray-800 dark:bg-white/5 dark:text-white"
      />

      {failed ? (
        <div className="flex items-center gap-3 text-sm text-error-500">
          Не удалось загрузить клиентов
          <button onClick={load} className="underline">Повторить</button>
        </div>
      ) : !data ? (
        <p className="text-sm text-gray-500">Загрузка…</p>
      ) : data.clients.length === 0 ? (
        <p className="text-sm text-gray-500">{q ? "Никого не нашли" : "Клиентов пока нет"}</p>
      ) : (
        <Card className="!p-2">
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {data.clients.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => setOpen(c)}
                  className="flex w-full items-center gap-4 rounded-2xl px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-white/5"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gray-100 text-sm font-semibold text-gray-700 dark:bg-white/10 dark:text-gray-200">
                    {(c.firstName[0] ?? "") + (c.lastName[0] ?? "") || "?"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-gray-900 dark:text-white">{fullName(c)}</span>
                    <span className="block truncate text-sm text-gray-500">{c.phone}</span>
                  </span>
                  {c.blocked && <Badge color="dark" size="sm">Заблокирован</Badge>}
                  <span className="text-sm text-gray-500">Записей: {c.bookingsCount}</span>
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
        <ClientModal
          client={open}
          onClose={() => setOpen(null)}
          onBlockChanged={load}
          onDeleted={() => {
            setOpen(null);
            load();
          }}
        />
      )}
    </div>
  );
}

function ClientModal({
  client,
  onClose,
  onBlockChanged,
  onDeleted,
}: {
  client: AdminClient;
  onClose: () => void;
  onBlockChanged: () => void;
  onDeleted: () => void;
}) {
  const call = useAdminCall();
  const [blocked, setBlocked] = useState(client.blocked);
  const [bookings, setBookings] = useState<AdminBooking[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    call((t) => api.client(t, client.id)).then(
      (d) => setBookings(d.bookings),
      () => setFailed(true),
    );
  }, [call, client.id]);

  async function toggleBlock() {
    setBusy(true);
    setError("");
    try {
      await call((t) => api.setClientBlocked(t, client.id, !blocked));
      setBlocked(!blocked);
      onBlockChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await call((t) => api.deleteClient(t, client.id));
      onDeleted();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось удалить");
      setBusy(false);
    }
  }

  const rows: [string, string | undefined][] = [
    ["Телефон", client.phone],
    ["Логин", client.username],
    ["Зарегистрирован", client.createdAt ? formatDateTime(client.createdAt) : undefined],
    ["Записей", client.bookingsCount.toString()],
  ];

  return (
    <Modal isOpen onClose={onClose} className="mx-4 w-full max-w-lg p-6 md:p-8">
      <h2 className="pr-12 text-xl font-bold tracking-tight text-gray-900 dark:text-white">{fullName(client)}</h2>
      {blocked && (
        <div className="mt-2">
          <Badge color="dark" size="sm">Заблокирован</Badge>
        </div>
      )}
      <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <React.Fragment key={k}>
            <dt className="text-gray-500">{k}</dt>
            <dd className="text-gray-900 dark:text-white">{v}</dd>
          </React.Fragment>
        ))}
      </dl>

      <h3 className="mt-6 text-sm font-medium text-gray-500">Последние записи</h3>
      {failed ? (
        <p className="mt-2 text-sm text-error-500">Не удалось загрузить записи</p>
      ) : !bookings ? (
        <p className="mt-2 text-sm text-gray-500">Загрузка…</p>
      ) : bookings.length === 0 ? (
        <p className="mt-2 text-sm text-gray-500">Записей нет</p>
      ) : (
        <ul className="mt-2 max-h-56 divide-y divide-gray-100 overflow-y-auto dark:divide-gray-800">
          {bookings.map((b) => (
            <li key={b.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-gray-900 dark:text-white">{formatDateTime(b.timestamp)}</span>
                <span className="block truncate text-gray-500">{b.barber.name ?? "барбер удалён"}</span>
              </span>
              <Badge color={BOOKING_COLOR[b.status]} size="sm">{BOOKING_LABEL[b.status]}</Badge>
            </li>
          ))}
        </ul>
      )}

      {error && <p className="mt-4 text-sm text-error-500">{error}</p>}
      <div className="mt-6 border-t border-gray-100 pt-5 dark:border-gray-800">
        {!confirming ? (
          <div className="flex flex-wrap gap-2">
            <button
              disabled={busy}
              onClick={toggleBlock}
              className="rounded-full px-5 py-3 text-sm font-medium text-gray-700 ring-1 ring-gray-300 disabled:opacity-50 dark:text-gray-300 dark:ring-gray-700"
            >
              {blocked ? "Разблокировать" : "Заблокировать"}
            </button>
            <button
              onClick={() => setConfirming(true)}
              className="rounded-full bg-error-50 px-5 py-3 text-sm font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500"
            >
              Удалить аккаунт
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Аккаунт, его отзывы и избранное будут удалены без возврата, будущие записи отменятся. Это нельзя отменить.
            </p>
            <div className="flex gap-2">
              <button
                disabled={busy}
                onClick={remove}
                className="rounded-full bg-error-500 px-5 py-3 text-sm font-medium text-white disabled:opacity-50"
              >
                Удалить навсегда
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
      </div>
    </Modal>
  );
}
