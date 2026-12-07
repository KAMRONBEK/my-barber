import { Suspense } from "react";
import BarbersView from "./BarbersView";

export default function BarbersPage() {
  return (
    <Suspense fallback={null}>
      <BarbersView />
    </Suspense>
  );
}
