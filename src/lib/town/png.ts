import { crc32, deflateSync } from "node:zlib";
import { PALETTE, SIDE } from "./pixels";

/** 一格放大成 8×8，存下来的图是 1024×1024 */
const ZOOM = 8;

function chunk(name: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(name, "latin1"), data]);
  const [length, check] = [Buffer.alloc(4), Buffer.alloc(4)];
  length.writeUInt32BE(data.length);
  check.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, check]);
}

/** 16 色的 PNG。颜色少又是大块大块的，一张只有几 KB，不用装图片处理的库。 */
export function toPng(pixels: Uint8Array): Uint8Array<ArrayBuffer> {
  const size = SIDE * ZOOM, stride = 1 + size / 2;
  const rows = Buffer.alloc(stride * size); // 每行开头的 0 表示这一行没有用滤镜
  for (let y = 0; y < SIDE; y++) {
    const line = Buffer.alloc(stride);
    for (let x = 0; x < SIDE; x++) line.fill(pixels[y * SIDE + x] * 17, 1 + (x * ZOOM) / 2, 1 + ((x + 1) * ZOOM) / 2);
    for (let i = 0; i < ZOOM; i++) line.copy(rows, (y * ZOOM + i) * stride);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([4, 3, 0, 0, 0], 8); // 一个点 4 位，颜色查表
  const colours = Buffer.from(PALETTE.map((colour) => colour.slice(1)).join(""), "hex");
  return new Uint8Array(Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", header), chunk("PLTE", colours), chunk("IDAT", deflateSync(rows, { level: 9 })), chunk("IEND", Buffer.alloc(0))]));
}
