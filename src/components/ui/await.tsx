import { Suspense, ViewTransition, type ReactNode } from "react";
import { Patient } from "./patient";

/** 等内容的地方都用它，不直接用 Suspense：内容来得快就不露出占位，来得慢时占位化开、内容落进来。 */
export function Await({ fallback, children }: { fallback?: ReactNode; children: ReactNode }) {
  return (
    <Suspense fallback={<Patient>{fallback && <ViewTransition exit="soak" default="none">{fallback}</ViewTransition>}</Patient>}>
      <ViewTransition enter="settle" default="none">{children}</ViewTransition>
    </Suspense>
  );
}
