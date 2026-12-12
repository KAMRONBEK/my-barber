"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React from "react";
import { useSidebar } from "../context/SidebarContext";

const items = [
  { name: "Обзор", path: "/" },
  { name: "Барберы", path: "/barbers" },
  { name: "Клиенты", path: "/clients" },
  { name: "Записи", path: "/bookings" },
  { name: "Жалобы", path: "/reports" },
  { name: "Рассылка", path: "/broadcast" },
  // The banner page stays out of the menu until the app shows the banner.
];

export const Wordmark = () => (
  <span className="text-xl font-bold tracking-tight text-gray-900 dark:text-white">
    my barber
  </span>
);

const AppSidebar: React.FC = () => {
  const pathname = usePathname();
  const { isMobileOpen, toggleMobileSidebar } = useSidebar();

  return (
    <aside
      className={`fixed top-0 left-0 z-50 flex h-screen w-[260px] flex-col border-r border-gray-200 bg-white px-5 py-6 transition-transform duration-300 dark:border-gray-800 dark:bg-gray-900 lg:translate-x-0 ${
        isMobileOpen ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <Link href="/" prefetch={false} className="mb-8 px-3">
        <Wordmark />
      </Link>
      <nav className="flex flex-col gap-1">
        {items.map((item) => {
          const active =
            item.path === "/" ? pathname === "/" : pathname.startsWith(item.path);
          return (
            <Link
              prefetch={false}
              key={item.path}
              href={item.path}
              onClick={() => isMobileOpen && toggleMobileSidebar()}
              className={`rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-brand-500 text-white dark:text-gray-900"
                  : "text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
              }`}
            >
              {item.name}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
};

export default AppSidebar;
