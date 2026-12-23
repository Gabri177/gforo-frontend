"use client";

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { saveCategories } from "@/lib/actions/boards";
import type { Category } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { CATEGORY_LIMITS, sameName } from "@/lib/boards";
import { useDictionary } from "@/lib/i18n/client";
import { hasText } from "@/lib/utils";

type Row = { key: number; id?: number; name: string };

/** 改名字、排先后、加和删都在这里，最后一起保存。 */
export function CategoryManager({ categories, onDone }: { categories: Category[]; onDone: () => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const [rows, setRows] = useState<Row[]>(() => categories.map(({ id, name }) => ({ key: id, id, name })));
  const [added, setAdded] = useState("");
  const [pending, run] = useSubmit();
  const move = (index: number, by: number) => setRows((current) => {
    const next = [...current];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    return next;
  });
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!hasText(added) || rows.length >= CATEGORY_LIMITS.count) return;
    setRows([...rows, { key: -Date.now(), name: added.trim() }]);
    setAdded("");
  };
  const names = rows.map(({ name }) => name.trim());
  const twice = names.some((name, index) => name && names.findIndex((other) => sameName(other, name)) !== index);
  const valid = names.every(hasText) && !twice;
  const save = () => run(async () => {
    // 写了名字还没点“加上”的，也一起存
    const pendingRow = hasText(added) && !names.some((name) => sameName(name, added)) ? [{ name: added.trim() }] : [];
    const result = await attempt(saveCategories([...rows.map(({ id, name }) => ({ id, name: name.trim() })), ...pendingRow]));
    if (!result.ok) return showError(result);
    toast.success(t.boardAdmin.categoriesSaved);
    onDone();
  });
  const icon = "pebble grid size-9 shrink-0 place-items-center text-muted transition-colors hover:bg-raised hover:text-ink disabled:opacity-30";
  return (
    <div className="space-y-4">
      <p className="text-muted">{t.boardAdmin.categoriesIntro}</p>
      {!rows.length && <p className="font-semibold">{t.boardAdmin.noCategories}</p>}
      <ul className="space-y-2">
        {rows.map((row, index) => (
          <li key={row.key} className="flex items-center gap-1">
            <Input value={row.name} maxLength={CATEGORY_LIMITS.name} aria-label={t.boardAdmin.categoryName(index + 1)} onChange={(event) => setRows(rows.map((other) => (other === row ? { ...row, name: event.target.value } : other)))} className="flex-1" />
            <button type="button" className={icon} disabled={!index} aria-label={t.boardAdmin.up(row.name)} onClick={() => move(index, -1)}><ArrowUp className="size-4" aria-hidden /></button>
            <button type="button" className={icon} disabled={index === rows.length - 1} aria-label={t.boardAdmin.down(row.name)} onClick={() => move(index, 1)}><ArrowDown className="size-4" aria-hidden /></button>
            <button type="button" className={icon} aria-label={t.boardAdmin.removeCategory(row.name)} onClick={() => setRows(rows.filter((other) => other !== row))}><X className="size-4" aria-hidden /></button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="flex gap-2">
        <Input value={added} maxLength={CATEGORY_LIMITS.name} placeholder={t.boardAdmin.newCategory} aria-label={t.boardAdmin.newCategory} onChange={(event) => setAdded(event.target.value)} className="flex-1" />
        <Button type="submit" className="h-12" disabled={!hasText(added)}><Plus className="size-4" strokeWidth={2.75} aria-hidden />{t.boardAdmin.addCategory}</Button>
      </form>
      {twice && <p role="alert" className="text-sm font-semibold text-danger">{t.codes[70043]}</p>}
      <div className="flex justify-end gap-2"><Button onClick={onDone}>{t.editor.cancel}</Button><Button variant="signal" pending={pending} disabled={!valid} onClick={save}>{t.mail.save}</Button></div>
    </div>
  );
}
