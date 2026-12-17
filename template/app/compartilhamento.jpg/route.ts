// A foto de um produto no formato do CARTÃO DO LINK: /compartilhamento.jpg?foto=<endereço da foto> (ver lib/cartao-do-link.ts).
// Passa sem a porta da prévia (ver middleware.ts). Quem busca a foto é o otimizador de imagem do Next, que só aceita os
// domínios liberados no next.config: esta rota não abre endereço que a loja já não abriria.
import { fotoEmJpeg, respostaJpeg } from "@/lib/cartao-do-link-imagem";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const { origin, searchParams } = new URL(req.url);
  const foto = searchParams.get("foto") ?? "";
  const daLoja = /^\/[^?#\\\s]+\.(png|jpe?g|webp|avif)$/i.test(foto);
  const otimizada = (w: number) => `/_next/image?url=${encodeURIComponent(foto)}&w=${w}&q=75`;
  const caminhos = [
    ...(daLoja || foto.startsWith("https://") ? [otimizada(1200), otimizada(1080)] : []), // 1080: a loja que tirou 1200 do next.config
    ...(daLoja ? [foto] : []),
  ];
  for (const caminho of caminhos) {
    try {
      const url = new URL(caminho, origin);
      if (url.origin !== origin) continue; // só busca na própria loja
      const r = await fetch(url, { headers: { accept: "image/jpeg,image/png" }, redirect: "manual", signal: AbortSignal.timeout(8_000) });
      if (r.ok && r.headers.get("content-type")?.startsWith("image/")) return respostaJpeg(await fotoEmJpeg(await r.arrayBuffer()));
    } catch (e) {
      console.warn("[cartao-do-link] a foto não abriu:", foto.slice(0, 200), e instanceof Error ? e.message : e);
    }
  }
  // sem foto, a imagem da loja; guardada por pouco tempo, para a foto entrar assim que voltar
  return new Response(null, { status: 307, headers: { Location: new URL("/opengraph-image", origin).toString(), "Cache-Control": "public, max-age=60" } });
}
