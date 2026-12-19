import { create } from "zustand";
import { supabase } from "./supabase";
import { callFunction } from "./functions";
import { currentWorkspaceId } from "../store/sync";

// ---------- instalação e atualização ----------
interface BeforeInstallPromptEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }

interface PwaState {
  /** Versão nova baixada, esperando a pessoa tocar em "Atualizar". */
  updateReady: boolean;
  /** Android e computador (Chrome/Edge): convite de instalação do navegador. */
  installEvent: BeforeInstallPromptEvent | null;
  installed: boolean;
  guideOpen: boolean;
}
export const usePwa = create<PwaState>(() => ({ updateReady: false, installEvent: null, installed: false, guideOpen: false }));

export const isStandalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function platform(): "ios" | "android" | "desktop" {
  const ua = navigator.userAgent;
  // iPadOS se apresenta como Mac: diferencia pela tela de toque.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "desktop";
}

let registration: ServiceWorkerRegistration | null = null;
let reloading = false;

export function setupPwa() {
  usePwa.setState({ installed: isStandalone() });
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); usePwa.setState({ installEvent: e as BeforeInstallPromptEvent }); });
  window.addEventListener("appinstalled", () => usePwa.setState({ installEvent: null, installed: true, guideOpen: false }));
  if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;

  // Aviso tocado com o sistema aberto: troca de tela sem recarregar.
  navigator.serviceWorker.addEventListener("message", (e) => {
    if (e.data?.type === "NAVIGATE" && typeof e.data.url === "string") {
      const u = new URL(e.data.url, location.href);
      if (u.origin === location.origin) location.hash = u.hash || "#/home";
    }
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (reloading) location.reload(); });

  window.addEventListener("load", async () => {
    try {
      registration = await navigator.serviceWorker.register("./sw.js", { scope: "./" });
    } catch { return; }
    const watch = (w: ServiceWorker | null) => w?.addEventListener("statechange", () => {
      if (w.state === "installed" && navigator.serviceWorker.controller) usePwa.setState({ updateReady: true });
    });
    if (registration.waiting && navigator.serviceWorker.controller) usePwa.setState({ updateReady: true });
    watch(registration.installing);
    registration.addEventListener("updatefound", () => watch(registration!.installing));
    // Procura versão nova ao voltar para o app e a cada 30 minutos.
    const check = () => registration?.update().catch(() => undefined);
    document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && check());
    setInterval(check, 30 * 60_000);
  });
}

/** Aplica a versão nova: o Service Worker novo assume e a página recarrega uma vez. */
export function applyUpdate() {
  const w = registration?.waiting;
  if (!w) return location.reload();
  reloading = true;
  w.postMessage("SKIP_WAITING");
}

export async function promptInstall() {
  const ev = usePwa.getState().installEvent;
  if (!ev) return false;
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  usePwa.setState({ installEvent: null });
  return outcome === "accepted";
}

// ---------- notificações push ----------
export interface PushPrefs { intimacoes: boolean; prazos: boolean; compromissos: boolean }
export type PushSupport = "ok" | "ios-instalar" | "sem-suporte" | "demo";

export function pushSupport(): PushSupport {
  if (!supabase) return "demo";
  const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  // No iPhone/iPad as notificações só existem no app instalado na Tela de Início (iOS 16.4 ou mais novo).
  if (platform() === "ios" && !isStandalone()) return "ios-instalar";
  return ok ? "ok" : "sem-suporte";
}

const b64ToBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const bytesToB64 = (b: ArrayBuffer | null) => (b ? btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : "");

function deviceName() {
  const p = platform(); const ua = navigator.userAgent;
  const nav = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  return `${p === "ios" ? (/iPad|Macintosh/.test(ua) ? "iPad" : "iPhone") : p === "android" ? "Android" : "Computador"} · ${nav}${isStandalone() ? " (app)" : ""}`;
}

async function swReady() {
  if (!registration) registration = (await navigator.serviceWorker.getRegistration("./")) ?? null;
  return registration ?? navigator.serviceWorker.ready;
}

/** Inscrição deste aparelho (ou null). */
export async function currentPush() {
  if (pushSupport() !== "ok") return null;
  const reg = await swReady();
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return null;
  const { data } = await supabase!.from("push_subscriptions").select("intimacoes, prazos, compromissos").eq("endpoint", sub.endpoint).maybeSingle();
  return data ? { sub, prefs: data as PushPrefs } : null;
}

/** Pede permissão (só depois de um toque da pessoa) e cadastra este aparelho. */
export async function enablePush(prefs: PushPrefs = { intimacoes: true, prazos: true, compromissos: true }) {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error(perm === "denied"
    ? "As notificações estão bloqueadas para este site. Libere nas configurações do navegador (ou do iPhone, em Ajustes › Notificações) e tente de novo."
    : "Permissão não concedida.");
  const { publicKey } = await callFunction<{ publicKey: string }>("push", { action: "chave" }, "As notificações funcionam no sistema online, com login.");
  const reg = await swReady();
  let sub = await reg.pushManager.getSubscription();
  const same = sub && bytesToB64(sub.options.applicationServerKey) === publicKey;
  if (sub && !same) { await sub.unsubscribe(); sub = null; }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
  const { data: u } = await supabase!.auth.getUser();
  if (!u.user) throw new Error("Entre no sistema de novo para ativar.");
  const { error } = await supabase!.from("push_subscriptions").upsert({
    endpoint: sub.endpoint, workspace_id: currentWorkspaceId(), user_id: u.user.id,
    p256dh: bytesToB64(sub.getKey("p256dh")), auth: bytesToB64(sub.getKey("auth")), device: deviceName(), ...prefs,
  }, { onConflict: "endpoint" });
  if (error) throw new Error("Não foi possível salvar a inscrição: " + error.message);
  return sub;
}

export async function updatePushPrefs(endpoint: string, prefs: Partial<PushPrefs>) {
  const { error } = await supabase!.from("push_subscriptions").update(prefs).eq("endpoint", endpoint);
  if (error) throw new Error(error.message);
}

export async function disablePush() {
  const reg = await swReady();
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  await supabase!.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
}

export const testPush = () => callFunction<{ enviados: number }>("push", { action: "testar" }, "As notificações funcionam no sistema online, com login.");
