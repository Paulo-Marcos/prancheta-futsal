import { Archivo_400Regular } from "@expo-google-fonts/archivo/400Regular";
import { Archivo_500Medium } from "@expo-google-fonts/archivo/500Medium";
import { Archivo_600SemiBold } from "@expo-google-fonts/archivo/600SemiBold";
import { Archivo_700Bold } from "@expo-google-fonts/archivo/700Bold";
import { Archivo_800ExtraBold } from "@expo-google-fonts/archivo/800ExtraBold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { adiantarPacote } from "@/compartilhado/lugar/abertura";
import { buscarPacote, ligarPacote } from "@/compartilhado/lugar/pacote";
import { cores } from "@/compartilhado/tema/tema";
import { buscarTelas } from "@/features/equipe/buscarTelas";
import { buscarDaEquipe } from "@/features/levar/buscarDaEquipe";
import { adiantarFontes } from "@/infraestrutura/aparelho/fontes";
import { ligarSemInternet } from "@/infraestrutura/aparelho/semInternet";
import { ligarServidor } from "@/infraestrutura/equipe/ligacao";
import { limparSeDesligada } from "@/infraestrutura/equipe/desligada";

void SplashScreen.preventAutoHideAsync();

ligarPacote(buscarDaEquipe);
// Ler e gravar as táticas da equipe espera o mesmo pacote das telas dela.
if (buscarTelas) ligarServidor(async () => (await buscarTelas!()).servidor);

const resgatar = async () => (await buscarPacote()).ficarComOQueEspera();

export default function Raiz() {
  const [carregadas, erro] = useFonts({
    Archivo_400Regular,
    Archivo_500Medium,
    Archivo_600SemiBold,
    Archivo_700Bold,
    Archivo_800ExtraBold,
  });
  // Sem a fonte o app ainda serve: segue com a do sistema em vez de travar na abertura.
  const pronto = carregadas || erro !== null;

  useEffect(adiantarFontes, []);
  useEffect(ligarSemInternet, []);
  useEffect(() => void adiantarPacote(), []);
  useEffect(() => void limparSeDesligada(resgatar), []);

  useEffect(() => {
    if (pronto) void SplashScreen.hideAsync();
  }, [pronto]);

  if (!pronto) return null;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: cores.fundo } }} />
  );
}
