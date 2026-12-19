/** Recorta a imagem no centro em quadrado e reduz para 256×256 (JPEG ~15 KB), para guardar junto do usuário. */
export async function fotoDePerfil(file: File, lado = 256): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Escolha um arquivo de imagem (JPG ou PNG).");
  if (file.size > 15 * 1024 * 1024) throw new Error("A imagem passa de 15 MB. Escolha outra.");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode().catch(() => { throw new Error("Não foi possível abrir esta imagem. Tente uma foto em JPG ou PNG."); });
    const m = Math.min(img.naturalWidth, img.naturalHeight);
    const c = document.createElement("canvas");
    c.width = c.height = lado;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#fff"; // PNG transparente não fica preto
    ctx.fillRect(0, 0, lado, lado);
    ctx.drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, lado, lado);
    return c.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
