// A porta da prévia. O formulário mora em ./porta.tsx; aqui só se escreve o CARTÃO DO LINK: quem recebe no WhatsApp o
// link de um produto da prévia vê a foto e o nome dele, e não o cartão da página inicial. Ver lib/cartao-da-porta.ts.
import type { Metadata } from "next";
import { headers } from "next/headers";
import { cartaoDaPorta } from "@/lib/cartao-da-porta";
import Porta from "./porta";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ de?: string | string[] }> }): Promise<Metadata> {
  const { de } = await searchParams;
  return cartaoDaPorta(typeof de === "string" ? de : "/", (await headers()).get("host"));
}

export default function AcessoPage() {
  return <Porta />;
}
