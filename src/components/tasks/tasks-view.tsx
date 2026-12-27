"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Archive, CheckCheck, FolderPlus, ListChecks, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { PageHeader, EmptyState, LoadingCards, ErrorState, Segmented } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input, Select, TextField } from "@/components/ui/field";
import { Dialog } from "@/components/ui/dialog";
import { TonePicker } from "@/components/ui/tone-picker";
import { useConfirm } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { useNow, useRows, useTable } from "@/lib/data/hooks";
import { PRIORITY_RANK, PRIORITIES } from "@/lib/options";
import { fmt } from "@/lib/format";
import { cn } from "@/lib/utils";
import { toneClass } from "@/config/branding";
import type { Task, TaskList } from "@/types/db";
import { TaskItem } from "./task-item";
import { TaskFormDialog } from "./task-form";
import { useTaskActions } from "./use-task-actions";

type View = "today" | "upcoming" | "overdue" | "all" | "waiting" | "completed" | "archived" | `list:${string}`;
type Sort = "due" | "priority" | "created";
type Group = "none" | "date" | "priority" | "list";

const BASE_VIEWS: { value: View; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "upcoming", label: "Upcoming" },
  { value: "overdue", label: "Overdue" },
  { value: "all", label: "All tasks" },
  { value: "waiting", label: "Waiting on others" },
  { value: "completed", label: "Completed" },
  { value: "archived", label: "Archived" },
];

export function TasksView() {
  const params = useSearchParams();
  const router = useRouter();
  const { today } = useNow();
  const { toggle } = useTaskActions();
  const [view, setView] = useState<View>("today");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("due");
  const [group, setGroup] = useState<Group>("none");
  const [editing, setEditing] = useState<Task | null>(null);
  const [creating, setCreating] = useState(false);
  const [listDialog, setListDialog] = useState<{ open: boolean; list?: TaskList }>({ open: false });
  const [quickTitle, setQuickTitle] = useState("");
  const { insert } = useTable<Task>("tasks");

  const tasksQ = useRows<Task[]>(["tasks", "top"], (sb) =>
    sb.from("tasks").select("*").is("parent_id", null).neq("status", "archived").order("due_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(2000),
  );
  const archivedQ = useRows<Task[]>(
    ["tasks", "archived"],
    (sb) => sb.from("tasks").select("*").is("parent_id", null).eq("status", "archived").order("updated_at", { ascending: false }).limit(300),
    { enabled: view === "archived" },
  );
  const subsQ = useRows<{ parent_id: string; status: string }[]>(["tasks", "sub-counts"], (sb) =>
    sb.from("tasks").select("parent_id,status").not("parent_id", "is", null).limit(5000),
  );
  const listsQ = useRows<TaskList[]>(["task_lists"], (sb) => sb.from("task_lists").select("*").eq("archived", false).order("position"));

  const tasks = useMemo(() => tasksQ.data ?? [], [tasksQ.data]);
  const lists = useMemo(() => listsQ.data ?? [], [listsQ.data]);
  const listName = (id: string | null) => lists.find((l) => l.id === id)?.name;

  // Deep link: /tasks?task=<id>
  const deepLink = params.get("task");
  useEffect(() => {
    if (!deepLink || !tasks.length) return;
    const t = tasks.find((x) => x.id === deepLink);
    if (t) setEditing(t);
    router.replace("/tasks");
  }, [deepLink, tasks, router]);

  const subCounts = useMemo(() => {
    const map = new Map<string, { done: number; total: number }>();
    for (const s of subsQ.data ?? []) {
      const c = map.get(s.parent_id) ?? { done: 0, total: 0 };
      c.total += 1;
      if (s.status === "done") c.done += 1;
      map.set(s.parent_id, c);
    }
    return map;
  }, [subsQ.data]);

  const open = tasks.filter((t) => t.status !== "done");
  const counts: Record<string, number> = {
    today: open.filter((t) => t.due_date && t.due_date <= today).length,
    upcoming: open.filter((t) => t.due_date && t.due_date > today).length,
    overdue: open.filter((t) => t.due_date && t.due_date < today).length,
    all: open.length,
    waiting: open.filter((t) => t.waiting_on || t.status === "waiting").length,
  };

  const filtered = useMemo(() => {
    let rows: Task[];
    const openRows = tasks.filter((t) => t.status !== "done");
    if (view === "today") rows = openRows.filter((t) => t.due_date && t.due_date <= today);
    else if (view === "upcoming") rows = openRows.filter((t) => t.due_date && t.due_date > today);
    else if (view === "overdue") rows = openRows.filter((t) => t.due_date && t.due_date < today);
    else if (view === "all") rows = openRows;
    else if (view === "waiting") rows = openRows.filter((t) => t.waiting_on || t.status === "waiting");
    else if (view === "completed") rows = tasks.filter((t) => t.status === "done");
    else if (view === "archived") rows = archivedQ.data ?? [];
    else rows = tasks.filter((t) => t.list_id === view.slice(5) && t.status !== "done");

    const q = query.trim().toLowerCase();
    if (q) {
      rows = rows.filter((t) =>
        [t.title, t.description, t.category, t.waiting_on, ...t.tags].some((v) => v?.toLowerCase().includes(q)),
      );
    }
    const sorted = [...rows];
    if (view === "completed") sorted.sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
    else if (sort === "due")
      sorted.sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || (a.due_time ?? "99").localeCompare(b.due_time ?? "99") || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
    else if (sort === "priority") sorted.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
    else sorted.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return sorted;
  }, [tasks, archivedQ.data, view, query, sort, today]);

  const groups = useMemo(() => {
    if (group === "none") return [{ key: "all", label: "", rows: filtered }];
    const map = new Map<string, { label: string; rows: Task[]; order: string }>();
    for (const t of filtered) {
      let key: string;
      let label: string;
      let order: string;
      if (group === "date") {
        if (!t.due_date) [key, label, order] = ["none", "No date", "9999"];
        else if (t.due_date < today && t.status !== "done") [key, label, order] = ["overdue", "Overdue", "0000"];
        else if (t.due_date === today) [key, label, order] = ["today", "Today", "0001"];
        else [key, label, order] = [t.due_date, fmt.long(t.due_date), t.due_date];
      } else if (group === "priority") {
        key = t.priority;
        label = PRIORITIES.find((p) => p.value === t.priority)?.label ?? t.priority;
        order = String(PRIORITY_RANK[t.priority]);
      } else {
        key = t.list_id ?? "none";
        label = listName(t.list_id) ?? "No list";
        order = t.list_id ? label : "zzz";
      }
      const g = map.get(key) ?? { label, rows: [], order };
      g.rows.push(t);
      map.set(key, g);
    }
    return [...map.entries()].sort((a, b) => a[1].order.localeCompare(b[1].order)).map(([key, g]) => ({ key, label: g.label, rows: g.rows }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, group, today, lists]);

  async function quickAdd(e: FormEvent) {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title) return;
    const listId = view.startsWith("list:") ? view.slice(5) : null;
    await insert.mutateAsync({
      title: title.slice(0, 300),
      due_date: view === "today" ? today : null,
      list_id: listId,
    });
    setQuickTitle("");
  }

  const viewLabel = view.startsWith("list:") ? listName(view.slice(5)) ?? "List" : BASE_VIEWS.find((v) => v.value === view)?.label;
  const loading = tasksQ.isLoading || (view === "archived" && archivedQ.isLoading);

  return (
    <div>
      <PageHeader
        title="Tasks"
        description="Everything you need to do, with priorities, lists and the things you are waiting on."
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> New task
          </Button>
        }
      />
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav aria-label="Task views" className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          <ul className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1 lg:flex-col lg:overflow-visible">
            {BASE_VIEWS.map((v) => (
              <li key={v.value} className="shrink-0">
                <button
                  type="button"
                  onClick={() => setView(v.value)}
                  aria-current={view === v.value ? "page" : undefined}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-[14px] font-medium transition-colors",
                    view === v.value ? "bg-sidebar text-white" : "hover:bg-black/5",
                    v.value === "overdue" && counts.overdue > 0 && view !== v.value && "text-danger",
                  )}
                >
                  {v.label}
                  {counts[v.value] ? <span className={cn("text-[12px]", view === v.value ? "text-white/70" : "text-muted")}>{counts[v.value]}</span> : null}
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-5 hidden items-center justify-between px-3 lg:flex">
            <p className="eyebrow">Lists</p>
            <button type="button" aria-label="New list" onClick={() => setListDialog({ open: true })} className="rounded-lg p-1 text-muted hover:bg-black/5 hover:text-ink">
              <FolderPlus className="h-4 w-4" />
            </button>
          </div>
          <ul className="no-scrollbar -mx-1 mt-2 flex gap-1 overflow-x-auto px-1 lg:mt-1 lg:flex-col">
            {lists.map((l) => {
              const value = `list:${l.id}` as View;
              return (
                <li key={l.id} className="group flex shrink-0 items-center">
                  <button
                    type="button"
                    onClick={() => setView(value)}
                    className={cn(
                      "flex flex-1 items-center gap-2.5 rounded-xl px-3 py-2 text-[14px] font-medium transition-colors",
                      view === value ? "bg-sidebar text-white" : "hover:bg-black/5",
                    )}
                  >
                    <span className={cn("h-2.5 w-2.5 rounded-full bg-[var(--tone-ink)]", toneClass(l.color))} />
                    {l.name}
                    <span className={cn("ml-auto text-[12px]", view === value ? "text-white/70" : "text-muted")}>
                      {open.filter((t) => t.list_id === l.id).length || ""}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Edit list ${l.name}`}
                    onClick={() => setListDialog({ open: true, list: l })}
                    className="ml-0.5 hidden rounded-lg p-1.5 text-muted hover:bg-black/5 group-hover:block focus:block"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
            <li className="shrink-0 lg:hidden">
              <Button size="sm" variant="ghost" onClick={() => setListDialog({ open: true })}>
                <FolderPlus className="h-4 w-4" /> New list
              </Button>
            </li>
          </ul>
        </nav>

        <section aria-label={viewLabel} className="min-w-0">
          <div className="card p-3.5 sm:p-5">
            <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <h2 className="text-[22px] font-bold tracking-tight">{viewLabel}</h2>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                <div className="relative col-span-2 sm:col-span-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
                  <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tasks" aria-label="Search tasks" className="!min-h-10 w-full !py-1.5 pl-9 text-sm sm:w-52" />
                </div>
                <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort by" className="!min-h-10 !py-1.5 text-sm">
                  <option value="due">Sort: due date</option>
                  <option value="priority">Sort: priority</option>
                  <option value="created">Sort: newest</option>
                </Select>
                <Select value={group} onChange={(e) => setGroup(e.target.value as Group)} aria-label="Group by" className="!min-h-10 !py-1.5 text-sm sm:hidden">
                  <option value="none">No groups</option>
                  <option value="date">Group: date</option>
                  <option value="priority">Group: priority</option>
                  <option value="list">Group: list</option>
                </Select>
                <Segmented
                  size="sm"
                  label="Group by"
                  value={group}
                  onChange={setGroup}
                  className="hidden sm:inline-flex"
                  options={[
                    { value: "none", label: "No groups" },
                    { value: "date", label: "Date" },
                    { value: "priority", label: "Priority" },
                    { value: "list", label: "List" },
                  ]}
                />
              </div>
            </div>

            {view !== "completed" && view !== "archived" ? (
              <form onSubmit={quickAdd} className="mb-4 flex gap-2">
                <Input
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder={view === "today" ? "Add a task for today, press Enter" : "Add a task, press Enter"}
                  aria-label="Quick add task"
                  maxLength={300}
                />
                <Button type="submit" variant="primary" loading={insert.isPending} aria-label="Add task">
                  <Plus className="h-4 w-4" />
                  <span className="hidden sm:inline">Add</span>
                </Button>
              </form>
            ) : null}

            {tasksQ.error ? (
              <ErrorState onRetry={() => tasksQ.refetch()} />
            ) : loading ? (
              <LoadingCards count={4} className="[&>*]:!h-14" />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={view === "completed" ? CheckCheck : view === "archived" ? Archive : ListChecks}
                title={query ? "No tasks match your search" : view === "today" ? "Nothing due today" : view === "completed" ? "No completed tasks yet" : "No tasks here"}
                description={view === "today" && !query ? "Enjoy the space, or add something above." : undefined}
                tone="sage"
              />
            ) : (
              <div className="space-y-5">
                {groups.map((g) => (
                  <div key={g.key}>
                    {g.label ? <p className="eyebrow mb-2">{g.label}</p> : null}
                    <ul className="space-y-2">
                      {g.rows.map((t) => (
                        <TaskItem
                          key={t.id}
                          task={t}
                          today={today}
                          onToggle={() => toggle(t)}
                          onOpen={() => setEditing(t)}
                          listName={listName(t.list_id)}
                          subCount={subCounts.get(t.id)}
                        />
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      <TaskFormDialog open={creating || !!editing} task={editing} onClose={() => { setCreating(false); setEditing(null); }}
        defaults={view.startsWith("list:") ? { list_id: view.slice(5) } : view === "today" ? { due_date: today } : undefined} />
      <ListDialog open={listDialog.open} list={listDialog.list} onClose={() => setListDialog({ open: false })} onDeleted={() => setView("all")} count={lists.length} />
    </div>
  );
}

function ListDialog({ open, list, onClose, onDeleted, count }: { open: boolean; list?: TaskList; onClose: () => void; onDeleted: () => void; count: number }) {
  const { insert, update, remove } = useTable<TaskList>("task_lists", ["tasks"]);
  const confirm = useConfirm();
  const toast = useToast();
  const [name, setName] = useState("");
  const [color, setColor] = useState("lavender");
  useEffect(() => {
    if (open) {
      setName(list?.name ?? "");
      setColor(list?.color ?? "lavender");
    }
  }, [open, list]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={list ? "Edit list" : "New list"}
      size="sm"
      footer={
        <>
          {list ? (
            <Button
              variant="ghost"
              className="mr-auto text-danger"
              onClick={async () => {
                if (!(await confirm({ title: `Delete “${list.name}”?`, message: "Tasks in this list are kept and moved to “No list”." }))) return;
                await remove.mutateAsync(list.id);
                toast.success("List deleted");
                onDeleted();
                onClose();
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!name.trim()}
            loading={insert.isPending || update.isPending}
            onClick={async () => {
              if (list) await update.mutateAsync({ id: list.id, name: name.trim(), color });
              else await insert.mutateAsync({ name: name.trim(), color, position: count });
              onClose();
            }}
          >
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus />
        <TonePicker value={color} onChange={setColor} />
      </div>
    </Dialog>
  );
}
