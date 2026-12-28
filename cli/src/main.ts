import { main } from "./commands/run.ts";

void main(process.argv.slice(2)).then((code) => {
  // 标准输出是管道时，写完再走，不能用 process.exit 切掉后半截
  process.exitCode = code;
  // 还有别的东西挂着（比如没关干净的连接）也不能让人干等
  setTimeout(() => process.exit(), 1000).unref();
});
