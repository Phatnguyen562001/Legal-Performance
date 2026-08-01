import React, { useState, useEffect, useMemo, useCallback } from "react";
import * as XLSX from "xlsx";

import { STORAGE_KEYS, PALETTE } from "./lib/constants";
import { uid, todayYMD, taskCompletionPct, taskTotalHours } from "./lib/timeUtils";
import { useDatabaseStorage } from "./lib/storage";
import { buildSeedCategories, buildSeedTasks } from "./data/seedData";

import { Sidebar, TopBar } from "./components/Layout";
import { TaskModal } from "./components/TaskModal";
import { TasksView } from "./components/TasksViews";
import { DashboardView } from "./components/DashboardView";
import { AnalyticsView } from "./components/AnalyticsView";
import { TaskTypesView } from "./components/TaskTypesView";
import { SettingsView } from "./components/SettingsView";
import { PrintReport } from "./components/PrintReport";

/* =========================================================================
   ROOT APP
   ========================================================================= */

export default function App() {
  const [tasks, setTasks] = useDatabaseStorage(STORAGE_KEYS.tasks, null);
  const [categories, setCategories] = useDatabaseStorage(STORAGE_KEYS.categories, null);
  const [holidays, setHolidays] = useDatabaseStorage(STORAGE_KEYS.holidays, []);
  const [theme, setTheme] = useDatabaseStorage(STORAGE_KEYS.theme, "light");
  useDatabaseStorage(STORAGE_KEYS.analyticsConfiguration, {});

  const [view, setView] = useState("dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({
    category: "",
    subcategory: "",
    priority: "",
    status: "",
    assigner: "",
    from: "",
    to: "",
  });
  const [modalTask, setModalTask] = useState(undefined); // undefined = closed, null = new, object = edit
  const [printData, setPrintData] = useState(null);

  useEffect(() => {
    if (tasks === null) setTasks(buildSeedTasks());
  }, [tasks, setTasks]);
  useEffect(() => {
    if (categories === null) setCategories(buildSeedCategories());
  }, [categories, setCategories]);

  const safeTasks = tasks || [];
  const safeCategories = categories || [];
  const holidaySet = useMemo(() => new Set(holidays), [holidays]);
  const categoryColors = useMemo(() => {
    const m = {};
    safeCategories.forEach((c, i) => {
      m[c.name] = PALETTE[i % PALETTE.length];
    });
    return m;
  }, [safeCategories]);

  const saveTask = useCallback(
    (data) => {
      if (modalTask && modalTask.id) {
        setTasks((prev) =>
          prev.map((t) => {
            if (t.id !== modalTask.id) return t;
            let completedAt = t.completedAt;
            if (data.status === "Completed" && t.status !== "Completed") completedAt = new Date().toISOString();
            if (data.status !== "Completed") completedAt = null;
            return { ...t, ...data, completedAt };
          })
        );
      } else {
        setTasks((prev) => [
          ...(prev || []),
          {
            ...data,
            id: uid(),
            createdAt: new Date().toISOString(),
            completedAt: data.status === "Completed" ? new Date().toISOString() : null,
          },
        ]);
      }
      setModalTask(undefined);
    },
    [modalTask, setTasks]
  );

  const deleteTask = useCallback(
    (id) => {
      setTasks((prev) => prev.filter((t) => t.id !== id));
      setModalTask(undefined);
    },
    [setTasks]
  );

  const changeStatus = useCallback(
    (id, status) => {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          let completedAt = t.completedAt;
          if (status === "Completed" && t.status !== "Completed") completedAt = new Date().toISOString();
          if (status !== "Completed") completedAt = null;
          return { ...t, status, completedAt };
        })
      );
    },
    [setTasks]
  );

  function exportExcel(list) {
    const rows = list.map((t) => ({
      Title: t.title,
      Category: t.category,
      Subcategory: t.subcategory,
      Priority: t.priority,
      Status: t.status,
      Assigner: t.assigner,
      Deadline: t.deadline,
      "Business hours only": t.trackBusinessHours !== false ? "Yes" : "No",
      "Completion %": taskCompletionPct(t),
      "Total Hours": +taskTotalHours(t, holidaySet).toFixed(2),
      Description: t.description,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [{ wch: 30 }, { wch: 14 }, { wch: 24 }, { wch: 10 }, { wch: 14 }, { wch: 22 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 40 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Tasks");
    XLSX.writeFile(wb, `legal-performance-tracker-${todayYMD()}.xlsx`);
  }

  function exportPdf(list) {
    setPrintData(list);
    setTimeout(() => {
      window.print();
      setPrintData(null);
    }, 50);
  }

  const titles = {
    dashboard: ["Dashboard", "Overview of your legal & compliance performance"],
    tasks: ["Tasks", "Manage, filter and track every task"],
    types: ["Task Types", "Performance measured separately per Task Type (Subcategory)"],
    analytics: ["Analytics", "Trends across time, category and workload"],
    settings: ["Settings", "Office hours, holidays and category configuration"],
  };

  return (
    <div className={theme === "dark" ? "dark" : ""}>
      <div className="app-shell min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0b0e14] dark:text-slate-100">
        <Sidebar view={view} setView={setView} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
        <div className="lg:pl-64">
          <TopBar
            title={titles[view][0]}
            subtitle={titles[view][1]}
            search={search}
            setSearch={setSearch}
            theme={theme}
            setTheme={setTheme}
            onNewTask={() => setModalTask(null)}
            setMobileOpen={setMobileOpen}
            showSearch={view === "tasks"}
          />
          <main className="px-4 py-5 lg:px-8">
            {view === "dashboard" && (
              <DashboardView
                tasks={safeTasks}
                holidaySet={holidaySet}
                categoryCount={safeCategories.length}
                onOpen={(t) => setModalTask(t)}
                onViewTypes={() => setView("types")}
              />
            )}
            {view === "tasks" && (
              <TasksView
                tasks={safeTasks}
                holidaySet={holidaySet}
                categories={safeCategories}
                categoryColors={categoryColors}
                filters={filters}
                setFilters={setFilters}
                search={search}
                onOpen={(t) => setModalTask(t)}
                onStatusChange={changeStatus}
                onExportExcel={exportExcel}
                onExportPdf={exportPdf}
              />
            )}
            {view === "types" && (
              <TaskTypesView
                tasks={safeTasks}
                holidaySet={holidaySet}
                categories={safeCategories}
                categoryColors={categoryColors}
                onOpenTask={(t) => setModalTask(t)}
              />
            )}
            {view === "analytics" && (
              <AnalyticsView tasks={safeTasks} holidaySet={holidaySet} categoryColors={categoryColors} theme={theme} />
            )}
            {view === "settings" && (
              <SettingsView
                holidays={holidays}
                setHolidays={setHolidays}
                categories={safeCategories}
                setCategories={setCategories}
                tasks={safeTasks}
                setTasks={setTasks}
                onResetDemo={() => {
                  setTasks(buildSeedTasks());
                  setCategories(buildSeedCategories());
                }}
              />
            )}
          </main>
        </div>
      </div>

      {modalTask !== undefined && (
        <TaskModal
          key={modalTask ? modalTask.id : "new"}
          task={modalTask}
          categories={safeCategories}
          holidaySet={holidaySet}
          onClose={() => setModalTask(undefined)}
          onSave={saveTask}
          onDelete={deleteTask}
        />
      )}

      {printData && <PrintReport tasks={printData} holidaySet={holidaySet} />}
    </div>
  );
}
