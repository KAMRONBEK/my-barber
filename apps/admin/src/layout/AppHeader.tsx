"use client";
import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";
import { useAuth } from "@/context/AuthContext";
import { useSidebar } from "@/context/SidebarContext";
import React from "react";

const AppHeader: React.FC = () => {
  const { toggleMobileSidebar } = useSidebar();
  const { session, signOut } = useAuth();

  return (
    <header className="sticky top-0 z-40 flex items-center justify-between border-b border-gray-200 bg-white/80 px-4 py-3 backdrop-blur dark:border-gray-800 dark:bg-gray-900/80 md:px-6">
      <button
        onClick={toggleMobileSidebar}
        aria-label="Меню"
        className="flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 text-gray-700 dark:border-gray-800 dark:text-gray-300 lg:invisible"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      <div className="flex items-center gap-3">
        <ThemeToggleButton />
        <span className="hidden text-sm text-gray-600 dark:text-gray-400 sm:block">
          {session?.name}
        </span>
        <button
          onClick={signOut}
          className="rounded-full border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-100 dark:border-gray-800 dark:text-gray-300 dark:hover:bg-white/5"
        >
          Выйти
        </button>
      </div>
    </header>
  );
};

export default AppHeader;
