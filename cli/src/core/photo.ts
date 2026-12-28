/**
 * 手机拍的照片里记着拍摄地点、时间和机型。网站上传时会去掉，这里也一样，直接传原图会把住在哪儿告诉所有人。
 * 只拿掉这些说明，画面一个点都不动；照片该转几度留着，不然会躺倒。
 */
const JPEG = [0xff, 0xd8, 0xff], PNG = [0x89, 0x50, 0x4e, 0x47];
const starts = (data: Uint8Array, bytes: number[], at = 0) => bytes.every((byte, i) => data[at + i] === byte);
const text = (data: Uint8Array, at: number, size: number) => Buffer.from(data.subarray(at, at + size)).toString("latin1");

export type Kind = "jpeg" | "png" | "gif" | "webp" | "heic" | "other";
export function kindOf(data: Uint8Array): Kind {
  if (starts(data, JPEG)) return "jpeg";
  if (starts(data, PNG)) return "png";
  if (text(data, 0, 4) === "GIF8") return "gif";
  if (text(data, 0, 4) === "RIFF" && text(data, 8, 4) === "WEBP") return "webp";
  if (text(data, 4, 4) === "ftyp" && /^(hei[cfsmx]|hev[cx]|mif1|msf1)$/.test(text(data, 8, 4))) return "heic";
  return "other";
}

export function withoutPlace(data: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  const kind = kindOf(data);
  try {
    return kind === "jpeg" ? jpeg(data) : kind === "png" ? png(data) : kind === "webp" ? webp(data) : data;
  } catch {
    return data;
  }
}

function glue(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const all = new Uint8Array(parts.reduce((size, one) => size + one.length, 0));
  let at = 0;
  for (const one of parts) { all.set(one, at); at += one.length; }
  return all;
}

function jpeg(data: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  const view = new DataView(data.buffer, data.byteOffset, data.length), kept: Uint8Array[] = [];
  let at = 2, turn = 1, dropped = false;
  while (at + 4 <= data.length && data[at] === 0xff) {
    const mark = data[at + 1]!;
    // 后面是画面本身
    if (mark === 0xda || mark === 0xd9) break;
    if (mark === 0xff) { at++; continue; }
    const size = view.getUint16(at + 2) + 2;
    if (at + size > data.length) return data;
    const exif = mark === 0xe1 && text(data, at + 4, 4) === "Exif";
    if (exif) turn = turnOf(data.subarray(at + 10, at + size)) ?? turn;
    // APP1 是 Exif 和 XMP，APP13 是 IPTC，FE 是随手写的备注
    if (mark === 0xe1 || mark === 0xed || mark === 0xfe) dropped = true;
    else kept.push(data.subarray(at, at + size));
    at += size;
  }
  if (!dropped) return data;
  // JFIF 要在最前面，转几度跟在它后面
  const first = kept[0]?.[1] === 0xe0 ? [kept.shift()!] : [];
  return glue([data.subarray(0, 2), ...first, ...(turn > 1 ? [turnOnly(turn)] : []), ...kept, data.subarray(at)]);
}

/** 从 Exif 里读出该转几度 */
function turnOf(tiff: Uint8Array): number | null {
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.length), little = text(tiff, 0, 2) === "II";
  if (tiff.length < 14) return null;
  const at = view.getUint32(4, little);
  if (at + 2 > tiff.length) return null;
  for (let i = 0, count = view.getUint16(at, little); i < count && at + 14 + i * 12 <= tiff.length; i++) {
    const entry = at + 2 + i * 12;
    if (view.getUint16(entry, little) === 0x0112) { const turn = view.getUint16(entry + 8, little); return turn >= 1 && turn <= 8 ? turn : null; }
  }
  return null;
}
/** 只写着转几度的 Exif */
const turnOnly = (turn: number) => Uint8Array.from([0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, turn, 0, 0, 0, 0, 0, 0]);

function png(data: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  const view = new DataView(data.buffer, data.byteOffset, data.length), kept: Uint8Array[] = [data.subarray(0, 8)];
  for (let at = 8; at + 12 <= data.length;) {
    const size = view.getUint32(at) + 12;
    if (at + size > data.length) return data;
    if (!["eXIf", "tEXt", "zTXt", "iTXt", "tIME"].includes(text(data, at + 4, 4))) kept.push(data.subarray(at, at + size));
    at += size;
  }
  return glue(kept);
}

function webp(data: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  const view = new DataView(data.buffer, data.byteOffset, data.length), kept: Uint8Array[] = [];
  for (let at = 12; at + 8 <= data.length;) {
    const size = view.getUint32(at + 4, true), whole = 8 + size + (size & 1), name = text(data, at, 4);
    if (at + 8 + size > data.length) return data;
    const chunk = data.slice(at, at + whole);
    // VP8X 里记着有没有 Exif（8）和 XMP（4），拿掉以后要一起改
    if (name === "VP8X") chunk[8]! &= ~0x0c;
    if (name !== "EXIF" && name !== "XMP ") kept.push(chunk);
    at += whole;
  }
  const all = glue([data.slice(0, 12), ...kept]);
  new DataView(all.buffer).setUint32(4, all.length - 8, true);
  return all;
}
