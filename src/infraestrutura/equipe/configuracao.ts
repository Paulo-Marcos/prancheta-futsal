import { Platform } from "react-native";

/**
 * Os dois valores são públicos, e o Expo os escreve no código ao exportar. Sem eles o app é o de
 * antes: sem aba Equipe, e sem o código que fala com o banco. Ver docs/adr/0008-entrar-com-o-google.md.
 */
export const ENDERECO_DO_BANCO = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
export const CHAVE_PUBLICA = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** O login no app das lojas vem depois: até lá, lá a equipe não aparece. */
export const EQUIPE_LIGADA =
  Platform.OS === "web" && ENDERECO_DO_BANCO !== "" && CHAVE_PUBLICA !== "";
