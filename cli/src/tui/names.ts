import type { User } from "../core/index.ts";
import { cleanLine } from "./engine/clean.ts";
import type { Lang, Words } from "./words.ts";

/** 匿名板块里的代号，和网站的 lib/alias.ts、后端的 Anonymity 一致 */
const ANIMALS: Record<Lang, string[]> = {
  zh: "橘猫 柴犬 小熊 兔子 企鹅 狐狸 熊猫 水豚 青蛙 猫头鹰 柯基 三花猫 仓鼠 大象 小鸡 浣熊 黑猫 考拉 绵羊 老虎 水獭 泰迪 章鱼 小鹿 垂耳兔 哈士奇 蜜蜂 小熊猫 小猪 北极熊 乌龟 猴子 蓝猫 耳廓狐 刺猬 狮子 小恐龙 比格犬 鸭子 树懒 老鼠 奶牛 六角恐龙 雪鸮 斑点狗 长颈鹿 海豹 暹罗猫".split(" "),
  en: "Tabby,Shiba,Bear,Rabbit,Penguin,Fox,Panda,Capybara,Frog,Owl,Corgi,Calico,Hamster,Elephant,Chick,Raccoon,Black Cat,Koala,Sheep,Tiger,Otter,Poodle,Octopus,Deer,Lop Rabbit,Husky,Bee,Red Panda,Piglet,Polar Bear,Turtle,Monkey,Grey Cat,Fennec,Hedgehog,Lion,Dino,Beagle,Duck,Sloth,Mouse,Cow,Axolotl,Snowy Owl,Dalmatian,Giraffe,Seal,Siamese".split(","),
};
const MOODS: Record<Lang, string[]> = {
  zh: "犯困的 散步的 发呆的 偷笑的 赶路的 淋雨的 哼歌的 嘴馋的 晒太阳的 数星星的 没睡醒的 爱脸红的 想太多的 慢吞吞的".split(" "),
  en: "Sleepy Strolling Dreamy Giggling Hurried Rainy Humming Hungry Sunny Starry Yawning Shy Pensive Slow".split(" "),
};

/** 给人看的名字，洗过了 */
export function nameOf(user: User | null | undefined, words: Words, lang: Lang): string {
  if (!user) return words.system;
  // 匿名的只有代号。帐号注销了什么都没有
  if (user.anonymous || (user.alias !== undefined && user.id === null)) {
    const alias = user.alias ?? -1;
    return alias < 0 ? words.anonymous : `${MOODS[lang][Math.floor(alias / 48) % MOODS[lang].length]}${lang === "en" ? " " : ""}${ANIMALS[lang][alias % 48]}`;
  }
  return cleanLine(user.name) || cleanLine(user.username) || words.gone;
}

/** 同一个人总是同一个数，用来挑颜色 */
export function seedOf(user: User | null | undefined): number {
  if (!user) return 0;
  if (user.anonymous || user.id === null) return (user.alias ?? 0) + 3;
  return user.id ?? 0;
}
