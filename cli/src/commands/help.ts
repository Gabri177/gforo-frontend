import { bold, cyan, dim, indent, join, lines, pad, show, type Shown } from "../text/style.ts";
import { lang, w } from "../text/words.ts";
import type { Command } from "./command.ts";
import { EVERYWHERE, type Value } from "./parse.ts";
import { json, mode, next, out, room } from "./terminal.ts";

/** 左边是怎么写，右边是做什么。窗口窄的时候，右边折行；再窄就写在下面 */
const table = (rows: [Shown, string][]): Shown => {
  const deep = 4, wide = room(), most = Math.min(34, Math.max(...rows.map(([left]) => left.width))), gap = (cells: number) => lines(" ".repeat(cells));
  const below = wide - deep - most - 2 < 22;
  return join(rows.map(([left, right]) => {
    if (below || left.width > most) return join([indent(left, wide, gap(deep)), indent(dim(right), wide, gap(below ? deep + 2 : deep + most + 2))]);
    return indent(dim(right), wide, gap(deep + most + 2), { first: show`${gap(deep)}${pad(left, most)}  ` });
  }));
};
const option = (name: string, value: Value): Shown => cyan(`--${name}${value === "flag" ? "" : typeof value === "string" ? ` <${value}>` : ` ${value.join("|")}`}`);
const call = (command: string) => (mode.inside ? command : `gforo ${command}`.trim());

export function overview(commands: Command[]): void {
  if (mode.json) return json({ commands: commands.map(({ name, also, options }) => ({ name, also, options })), exitCodes: Object.fromEntries(w.help.exits) });
  const rows = (group: Command["group"]) => commands.filter((command) => command.group === group).map(({ name }): [Shown, string] => [show`${cyan(name)} ${dim(w.help.args[name] ?? "")}`, w.help.commands[name] ?? ""]);
  out(join([
    show`\n${indent(show`${bold("gforo")}  ${w.about}`, room())}\n`,
    indent(show`${dim(w.help.start)}: ${cyan("gforo")}`, room()),
    ...(["read", "write", "people", "more"] as const).map((group) => show`\n  ${bold(w.help.groups[group])}\n${table(rows(group))}`),
    show`\n  ${bold(w.help.everywhere)}\n${table(Object.entries(EVERYWHERE).map(([name, value]): [Shown, string] => [option(name, value), w.help.option[name] ?? ""]))}`,
    show`\n  ${bold(w.help.codes)}\n${table(w.help.exits.map(([code, what]): [Shown, string] => [show`${String(code).padStart(3)}`, what]))}\n`,
  ]));
  next([w.help.more, "help post"]);
}

export function explain(command: Command): void {
  const { name, also, options, examples } = command;
  if (mode.json) return json({ name, also, options, examples: examples.map((one) => `gforo ${one[lang]}`) });
  const rows = Object.entries(options).map(([key, value]): [Shown, string] => [option(key, value), w.help.option[key] ?? ""]);
  out(join([
    show`\n${indent(show`${bold(name)}  ${w.help.commands[name]}`, room())}\n`,
    indent(show`${dim(w.help.usage)}: ${cyan(`${call(name)} ${w.help.args[name] ?? ""}`.trim())}`, room()),
    also.length > 0 && indent(show`${dim(w.help.or)}: ${also.join(lang === "zh" ? "、" : ", ")}`, room()),
    rows.length > 0 && show`\n  ${bold(w.help.options)}\n${table(rows)}`,
    examples.length > 0 && show`\n  ${bold(w.help.examples)}\n${join(examples.map((one) => indent(cyan(call(one[lang])), room(), show`    `)))}`,
    show``,
  ]));
}
