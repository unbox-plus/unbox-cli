// A imagem do cartão do link em JPEG de 1200×630, o formato que todo leitor de link abre.
//
// O `sharp` é o mesmo que o Next já instala para o otimizador de imagem (mesma faixa de versão no package.json): declarado
// porque este arquivo o importa, sem pacote novo na instalação.
import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

/** A imagem de compartilhamento da marca (public/brand/compartilhamento.jpg). Nulo enquanto ela não existe. */
export async function imagemDaMarca(): Promise<Uint8Array | null> {
  try { return new Uint8Array(await readFile(join(process.cwd(), "public/brand/compartilhamento.jpg"))); } catch { return null; }
}

/** A foto inteira, sem corte, centrada em fundo branco. */
export async function fotoEmJpeg(foto: ArrayBuffer): Promise<Uint8Array> {
  return new Uint8Array(await sharp(Buffer.from(foto), { limitInputPixels: 60_000_000 })
    .rotate().flatten({ background: "white" }).resize(1200, 630, { fit: "contain", background: "white" })
    .jpeg({ quality: 85, mozjpeg: true }).toBuffer());
}

export async function emJpeg(imagem: ArrayBuffer): Promise<Uint8Array> {
  return new Uint8Array(await sharp(Buffer.from(imagem)).jpeg({ quality: 90 }).toBuffer());
}

export function respostaJpeg(imagem: Uint8Array, cache = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800") {
  return new Response(new Uint8Array(imagem), { headers: { "Content-Type": "image/jpeg", "Cache-Control": cache } });
}
