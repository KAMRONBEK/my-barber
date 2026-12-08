import { Suspense } from "react";
import ReportsView from "./ReportsView";

export default function ReportsPage() {
  return (
    <Suspense fallback={null}>
      <ReportsView />
    </Suspense>
  );
}
