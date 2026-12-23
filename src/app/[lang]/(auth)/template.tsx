import type { ReactNode } from "react";
import { PageFlow } from "@/components/ui/page-flow";

export default function Template({ children }: { children: ReactNode }) {
  return <PageFlow>{children}</PageFlow>;
}
