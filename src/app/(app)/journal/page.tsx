import { Suspense } from "react";
import { JournalView } from "@/components/journal/journal-view";

export const metadata = { title: "Journal" };

export default function JournalPage() {
  return (
    <Suspense>
      <JournalView />
    </Suspense>
  );
}
