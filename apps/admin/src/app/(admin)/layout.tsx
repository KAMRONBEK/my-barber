"use client";

import { useAuth } from "@/context/AuthContext";
import AppHeader from "@/layout/AppHeader";
import AppSidebar from "@/layout/AppSidebar";
import Backdrop from "@/layout/Backdrop";
import { useRouter } from "next/navigation";
import React, { useEffect } from "react";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (session === null) router.replace("/signin");
  }, [session, router]);

  // Nothing of the panel is drawn before the stored session was read.
  if (!session) return null;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Sidebar and Backdrop */}
      <AppSidebar />
      <Backdrop />
      {/* Main Content Area */}
      <div className="lg:ml-[260px]">
        {/* Header */}
        <AppHeader />
        {/* Page Content */}
        <div className="mx-auto max-w-5xl p-4 md:p-8">{children}</div>
      </div>
    </div>
  );
}
