"use client";
import Card from "@/components/ui/Card";
import { useAdminCall } from "@/context/AuthContext";
import { api, StatsSummary } from "@/lib/api";
import Link from "next/link";
import React, { useEffect, useState } from "react";

function Stat({ label, value, href }: { label: string; value: number; href?: string }) {
  const body = (
    <Card className={`h-full ${href ? "transition-colors hover:bg-gray-50 dark:hover:bg-white/5" : ""}`}>
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-white">{value}</p>
    </Card>
  );
  return href ? <Link href={href} prefetch={false} className="block">{body}</Link> : body;
}

export default function Overview() {
  const call = useAdminCall();
  const [stats, setStats] = useState<StatsSummary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    call((t) => api.stats(t)).then(setStats, () => setFailed(true));
  }, [call]);

  if (failed) return <p className="text-sm text-error-500">Не удалось загрузить данные</p>;
  if (!stats) return <p className="text-sm text-gray-500">Загрузка…</p>;

  const b = stats.barbersByApprovalStatus;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Обзор</h1>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Ждут одобрения" value={b.pending} href="/barbers?status=pending" />
        <Stat label="Одобрены" value={b.approved} href="/barbers?status=approved" />
        <Stat label="Отклонены" value={b.rejected} href="/barbers?status=rejected" />
        <Stat label="Заблокированы" value={b.suspended} href="/barbers?status=suspended" />
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <Stat label="Новые жалобы" value={stats.reportsNew} href="/reports?status=submitted" />
        <Stat label="Записей за 7 дней" value={stats.bookingsLast7Days} href="/bookings?period=7d" />
        <Stat label="Записей за 30 дней" value={stats.bookingsLast30Days} href="/bookings?period=30d" />
      </div>
    </div>
  );
}
