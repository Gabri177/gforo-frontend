import { z } from "zod";
import { isImageSrc } from "../files";

/** 图片的地址，规则和页面上显示时用的一样。 */
export const imageSrc = (max: number) => z.string().trim().max(max).refine(isImageSrc);
