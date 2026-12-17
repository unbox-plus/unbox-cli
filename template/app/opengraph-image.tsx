import { ImageResponse } from "next/og";
import { emJpeg, imagemDaMarca, respostaJpeg } from "@/lib/cartao-do-link-imagem";

// Imagem de compartilhamento (Open Graph / Twitter). Quando a marca tiver a dela, salve como
// public/brand/compartilhamento.jpg (1200×630, JPEG, até 600 KB): ela entra no próximo build, sem mexer em
// código. Enquanto o arquivo não existe, sai o desenho abaixo, o nome da loja sobre a cor primária, para
// NENHUM compartilhamento sair sem imagem nem com a de outra loja.
export const runtime = "nodejs";
export const alt = "Minha Loja";
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

const SITE_NAME = "Minha Loja";
// Hex literal é obrigatório aqui: o satori (ImageResponse) não lê variável de CSS. O CLI
// reescreve estas duas linhas com a cor da marca no scaffold (src/theme.js). Se o medidor de
// sistema acusar estes dois hex, é exceção declarada, não vazamento.
const PRIMARY = "#18181B";
const PRIMARY_FG = "#FFFFFF";

export default async function OgImage() {
  const pronta = await imagemDaMarca();
  if (pronta) return respostaJpeg(pronta);
  const desenho = new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column",
          alignItems: "flex-start", justifyContent: "flex-end", padding: 72,
          background: PRIMARY, color: PRIMARY_FG, fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ fontSize: 84, fontWeight: 800, letterSpacing: -2, lineHeight: 1.05 }}>{SITE_NAME}</div>
        <div style={{ marginTop: 18, fontSize: 30, opacity: 0.8 }}>Loja online</div>
      </div>
    ),
    size,
  );
  return respostaJpeg(await emJpeg(await desenho.arrayBuffer()));
}
