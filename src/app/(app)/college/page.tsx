import { Suspense } from "react";
import { CollegeView } from "@/components/college/college-view";

export const metadata = { title: "College" };

export default function CollegePage() {
  return (
    <Suspense>
      <CollegeView />
    </Suspense>
  );
}
