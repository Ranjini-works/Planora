"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, CalendarPlus, GraduationCap, ImagePlus, ListPlus, NotebookPen, Repeat, Wallet } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Select, TextField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useNow, useTable } from "@/lib/data/hooks";
import { toneClass } from "@/config/branding";
import { cn } from "@/lib/utils";
import type { LearningItem, LearningKind } from "@/types/db";
import { TaskFormDialog } from "@/components/tasks/task-form";
import { EventFormDialog } from "@/components/calendar/event-form";
import { HabitFormDialog } from "@/components/routines/habit-form";
import { AssignmentFormDialog } from "@/components/college/assignments";
import { TransactionFormDialog } from "@/components/finance/finance-forms";
import { UploadDialog } from "@/components/memories/upload-dialog";

export type QuickAddType = "task" | "event" | "habit" | "assignment" | "expense" | "learning" | "memory" | "journal";

const OPTIONS: { type: QuickAddType; label: string; icon: typeof ListPlus; tone: string; hint: string }[] = [
  { type: "task", label: "Task", icon: ListPlus, tone: "sage", hint: "To-do with due date" },
  { type: "event", label: "Event", icon: CalendarPlus, tone: "lavender", hint: "Calendar entry" },
  { type: "habit", label: "Habit", icon: Repeat, tone: "peach", hint: "Daily routine" },
  { type: "assignment", label: "Assignment", icon: GraduationCap, tone: "blue", hint: "College deadline" },
  { type: "expense", label: "Expense", icon: Wallet, tone: "butter", hint: "Money spent" },
  { type: "learning", label: "Learning", icon: BookOpen, tone: "mint", hint: "Book, podcast…" },
  { type: "memory", label: "Memory", icon: ImagePlus, tone: "rose", hint: "Upload photos" },
  { type: "journal", label: "Journal", icon: NotebookPen, tone: "neutral", hint: "Today's entry" },
];

export function QuickAddDialog({ open, initialType, onClose }: { open: boolean; initialType?: QuickAddType; onClose: () => void }) {
  const router = useRouter();
  const { today } = useNow();
  const [chosen, setChosen] = useState<QuickAddType | null>(null);
  const [lastOpen, setLastOpen] = useState(false);

  // Reset when reopened; jump straight to a type when one is requested.
  if (open !== lastOpen) {
    setLastOpen(open);
    setChosen(open ? initialType ?? null : null);
  }

  const close = () => {
    setChosen(null);
    onClose();
  };

  function choose(t: QuickAddType) {
    if (t === "journal") {
      close();
      router.push(`/journal?date=${today}`);
      return;
    }
    setChosen(t);
  }

  return (
    <>
      <Dialog open={open && !chosen} onClose={close} title="Quick add" description="Press C anywhere to open this.">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {OPTIONS.map((o) => (
            <li key={o.type}>
              <button type="button" onClick={() => choose(o.type)} className={cn("lift flex w-full flex-col items-start gap-2 rounded-2xl bg-[var(--tone-bg)] p-3.5 text-left", toneClass(o.tone))}>
                <o.icon className="h-5 w-5 text-[var(--tone-ink)]" />
                <span>
                  <span className="block text-[14.5px] font-semibold">{o.label}</span>
                  <span className="block text-[12px] text-muted">{o.hint}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Dialog>
      <TaskFormDialog open={open && chosen === "task"} onClose={close} defaults={{ due_date: today }} />
      <EventFormDialog open={open && chosen === "event"} onClose={close} />
      <HabitFormDialog open={open && chosen === "habit"} onClose={close} count={99} />
      <AssignmentFormDialog open={open && chosen === "assignment"} onClose={close} />
      <TransactionFormDialog open={open && chosen === "expense"} onClose={close} defaultKind="expense" />
      <UploadDialog open={open && chosen === "memory"} onClose={close} />
      <LearningQuickDialog open={open && chosen === "learning"} onClose={close} />
    </>
  );
}

function LearningQuickDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { insert } = useTable<LearningItem>("learning_items");
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [creator, setCreator] = useState("");
  const [kind, setKind] = useState<LearningKind>("book");
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await insert.mutateAsync({ title: title.trim().slice(0, 300), creator: creator.trim() || null, kind, status: "want" });
    toast.success("Added to Learning");
    setTitle("");
    setCreator("");
    onClose();
  }
  return (
    <Dialog open={open} onClose={onClose} title="Add to Learning" size="sm"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" type="submit" form="learning-quick" loading={insert.isPending}>Add</Button></>}>
      <form id="learning-quick" onSubmit={submit} className="space-y-4">
        <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus maxLength={300} />
        <TextField label="Author / host" value={creator} onChange={(e) => setCreator(e.target.value)} optional />
        <Field label="Type">
          <Select value={kind} onChange={(e) => setKind(e.target.value as LearningKind)}>
            <option value="book">Book</option>
            <option value="podcast">Podcast</option>
            <option value="article">Article</option>
            <option value="course">Course</option>
            <option value="other">Other</option>
          </Select>
        </Field>
      </form>
    </Dialog>
  );
}
