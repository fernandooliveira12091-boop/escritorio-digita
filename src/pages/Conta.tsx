import { Camera, Copy, LifeBuoy, Mail, MessageCircle, Trash2 } from "lucide-react";
import { fotoDePerfil } from "../lib/photo";
import { AppENotificacoes } from "../components/PwaUi";
import { DATA_DELETION_URL, PRIVACY_URL } from "../lib/legal";
import { useRef, useState } from "react";
import { Avatar, Field, PageHeader } from "../components/ui/basics";
import { cloudMode } from "../lib/supabase";
import { useUi } from "../store/ui";
import { useCurrentUser, useStore } from "../store/useStore";

const SUPPORT = {
  whatsapp: "+55 61 99165-8755",
  whatsappLink: "https://wa.me/5561991658755",
  email: "fernandoolliveiradv@gmail.com",
};

export function Suporte() {
  const showToast = useUi((s) => s.showToast);
  const user = useCurrentUser();
  const message = `Olá! Aqui é ${user.name}. Tenho uma dúvida sobre o Escritório Digital: `;
  const copy = (text: string) =>
    navigator.clipboard?.writeText(text).then(() => showToast("Copiado"), () => showToast("Selecione o texto para copiar"));
  return (
    <>
      <PageHeader title="Suporte" subtitle="Dúvidas sobre o sistema, problemas de acesso ou sugestões: fale com o responsável pelo Escritório Digital." />
      <div className="grid grid-cols-1 max-w-3xl gap-4 sm:grid-cols-2">
        <div className="card flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <MessageCircle className="text-green-600" />
            <span><span className="muted block text-xs">WhatsApp</span><b className="tabular-nums select-all">{SUPPORT.whatsapp}</b></span>
          </div>
          <div className="flex flex-wrap gap-2">
            <a className="btn border-green-600 bg-green-600 text-white hover:bg-green-700 dark:border-green-600 dark:bg-green-600 dark:hover:bg-green-700" href={`${SUPPORT.whatsappLink}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">Abrir WhatsApp</a>
            <button className="btn" onClick={() => copy(SUPPORT.whatsapp)}><Copy size={16} /> Copiar</button>
          </div>
        </div>
        <div className="card flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <Mail className="text-primary" />
            <span className="min-w-0"><span className="muted block text-xs">E-mail</span><b className="block truncate select-all">{SUPPORT.email}</b></span>
          </div>
          <div className="flex flex-wrap gap-2">
            <a className="btn-primary" href={`mailto:${SUPPORT.email}?subject=${encodeURIComponent("Suporte - Escritório Digital")}&body=${encodeURIComponent(message)}`}>Enviar e-mail</a>
            <button className="btn" onClick={() => copy(SUPPORT.email)}><Copy size={16} /> Copiar</button>
          </div>
        </div>
      </div>
      <p className="muted max-w-3xl text-sm">
        Privacidade: <a className="link" href={PRIVACY_URL} target="_blank" rel="noreferrer">Política de Privacidade</a> · <a className="link" href={DATA_DELETION_URL} target="_blank" rel="noreferrer">Exclusão de dados</a>
      </p>
    </>
  );
}

export function Perfil() {
  const user = useCurrentUser();
  const { patch } = useStore();
  const showToast = useUi((s) => s.showToast);
  const [f, setF] = useState({ name: user.name, email: user.email });
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <PageHeader title="Meu perfil" />
      <form className="card max-w-xl space-y-4" onSubmit={(e) => { e.preventDefault(); patch("users", user.id, f); showToast("Perfil atualizado"); }}>
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => fileRef.current?.click()} className="group relative rounded-full focus-visible:ring-2 focus-visible:ring-primary" aria-label={user.photo ? "Trocar foto de perfil" : "Adicionar foto de perfil"}>
            <Avatar user={user} size={80} />
            <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-on shadow-soft ring-2 ring-surface"><Camera size={15} aria-hidden /></span>
          </button>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{user.name}</p><p className="muted text-sm">{user.role}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="btn h-8 px-3 text-xs" disabled={busy} onClick={() => fileRef.current?.click()}><Camera size={14} /> {busy ? "Preparando…" : user.photo ? "Trocar foto" : "Adicionar foto"}</button>
              {user.photo && <button type="button" className="btn-ghost h-8 px-3 text-xs" onClick={() => { patch("users", user.id, { photo: undefined }); showToast("Foto removida"); }}><Trash2 size={14} /> Remover</button>}
            </div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={async (e) => {
            const file = e.target.files?.[0]; e.target.value = ""; if (!file) return;
            setBusy(true);
            try { patch("users", user.id, { photo: await fotoDePerfil(file) }); showToast("Foto de perfil atualizada"); }
            catch (err) { showToast((err as Error).message); }
            finally { setBusy(false); }
          }} />
        </div>
        <p className="muted -mt-2 text-xs">A foto aparece no cantinho do topo e nas suas tarefas, para toda a equipe. Ela é recortada em quadrado pelo centro.</p>
        <Field label="Nome">{(id) => <input id={id} className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
        <Field label="E-mail">{(id) => <input id={id} type="email" className="input" disabled={cloudMode} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />}</Field>
        {cloudMode && <p className="muted text-xs">O e-mail é o da sua conta de acesso.</p>}
        <button className="btn-primary">Salvar</button>
      </form>
      <AppENotificacoes />
      <p className="muted flex items-center gap-2 text-sm"><LifeBuoy size={16} /> Para trocar de perfil de acesso, fale com um gestor do escritório.</p>
    </>
  );
}
