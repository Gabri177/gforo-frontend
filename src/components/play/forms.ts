import type { PlayKind } from "@/lib/api/types";
import type { PlayForm } from "@/lib/play";
import { form as bounty } from "./bounty/form";
import { form as challenge } from "./challenge/form";
import { form as debate } from "./debate/form";
import { form as prophecy } from "./prophecy/form";
import { form as relay } from "./relay/form";

// 每种玩法的设置长得不一样，交给它自己的编辑框和检查去认
type Any = PlayForm<unknown> | null;
/** 发帖页上按这个顺序排 */
const all: Record<PlayKind, Any> = { BOUNTY: bounty as Any, DEBATE: debate as Any, PROPHECY: prophecy as Any, RELAY: relay as Any, CHALLENGE: challenge as Any };

export const playForms = Object.entries(all).flatMap(([kind, form]) => (form ? [{ kind: kind as PlayKind, ...form }] : []));
export const playForm = (kind: unknown) => playForms.find((form) => form.kind === kind);
