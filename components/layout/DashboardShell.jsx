"use client";

import { useState } from "react";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function DashboardShell({ children }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#f8fafb]">
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className={`min-h-screen transition-all duration-300 ${
        collapsed ? "lg:ml-[78px]" : "lg:ml-[260px]"
      }`}>
        <Topbar
          setCollapsed={setCollapsed}
          setMobileOpen={setMobileOpen}
        />

        <main className="min-h-[calc(100vh-76px)] p-4 sm:p-6 lg:p-7">
          {children}
        </main>
      </div>
    </div>
  );
}