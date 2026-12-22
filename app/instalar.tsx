import Head from "expo-router/head";
import { TelaDeInstalar } from "@/features/instalar/TelaDeInstalar";

export default function Instalar() {
  return (
    <>
      <Head>
        <title>Instalar o app | Prancheta</title>
      </Head>
      <TelaDeInstalar />
    </>
  );
}
