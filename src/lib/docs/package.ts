'use client';

import { DOCS, BONUS_DOC_IDS, KIT_DOC_IDS, exportScale, fileName, isA4, renderPageChecked, whiteUnder } from './render';
import { BONUS_PLAN, KIT_PLAN } from './plan';
import { composeSheets, plannedPageIds, sheetsToPdf, type RenderedPage } from './print';
import type { DocContext, DocDef } from './types';
import { hasBothDates } from '@/lib/pet';

export interface PackageFile {
  /** Nome do arquivo no Storage (sem pasta). */
  name: string;
  /** Nome amigável para o e-mail/download. */
  label: string;
  kind: 'kit-pdf' | 'bonus-pdf' | 'zip' | 'ficha' | 'natal-arte' | 'natal-pdf' | 'natal-zip' | 'figurinha' | 'figurinhas-zip';
  blob: Blob;
  type: string;
}

/**
 * A ficha só é vista no celular de quem escaneia o QR Code: não precisa da resolução de impressão.
 * Era gerada com 1800 x 3200 px (~1,5 MB). Com 1080 px de largura (tela de celular) fica ~5x menor e nítida.
 */
async function fichaLeve(canvas: HTMLCanvasElement): Promise<Blob> {
  const w = Math.min(1080, canvas.width);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = Math.round((canvas.height * w) / canvas.width);
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(canvas, 0, 0, c.width, c.height);
  const b = await toBlob(c, 'image/jpeg', 0.82);
  c.width = 0;
  return b;
}

const toBlob = (canvas: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), type, q));

const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new Image();
    im.onload = () => (im.decode ? im.decode().catch(() => undefined).then(() => resolve(im)) : resolve(im));
    im.onerror = () => reject(new Error('imagem da peça'));
    im.src = src;
  });

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * Gera o pacote final de um pet, desenhando cada página uma única vez:
 * - PDF do kit, na ordem do plano de impressão (src/lib/docs/plan.ts): capa, sumário,
 *   instruções e documentos (peças pequenas em tamanho real, organizadas por documento)
 * - PDF de bônus personalizados (Kit Aniversário e Kit Quem Cuida), com o passo a passo na capa
 *   (Calendário, Guia de Viagem e order bumps são PDFs prontos à parte, enviados por link/anexo)
 * - ZIP com todas as imagens em alta resolução (para quem quiser as imagens soltas)
 * - Imagem da identidade (é o que abre ao escanear o QR Code)
 */
export async function buildPackage(c: DocContext, onProgress?: (done: number, total: number) => void): Promise<PackageFile[]> {
  const ctx = { ...c, preview: false };
  const { zipSync } = await import('fflate');
  const groups: [string, DocDef[]][] = [
    ['', [DOCS.guia]],
    ['Documentos', KIT_DOC_IDS.map((id) => DOCS[id])],
    ['Bonus', BONUS_DOC_IDS.map((id) => DOCS[id])],
  ];
  const planned = plannedPageIds();
  const pageCount = groups.reduce((s, [, docs]) => s + docs.reduce((n, d) => n + d.pages.length, 0), 0);
  const total = pageCount + planned.size + 3;
  let done = 0;
  const tick = () => onProgress?.(++done, total);

  const zipFiles: Record<string, [Uint8Array, { level: 0 }]> = {};
  const rendered = new Map<string, RenderedPage>();
  let ficha: Blob | null = null;

  for (const [group, docs] of groups) {
    for (const doc of docs) {
      for (let i = 0; i < doc.pages.length; i++) {
        const page = doc.pages[i];
        const a4 = isA4(page);
        const canvas = await renderPageChecked(doc, i, ctx, a4 ? 2 : exportScale(page));
        if (!page.shape) whiteUnder(canvas);
        if (group) {
          // Imagem para o ZIP: PNG nos formatos recortados (fundo transparente), JPEG no resto.
          const png = !!page.shape;
          const img = await toBlob(canvas, png ? 'image/png' : 'image/jpeg', png ? undefined : 0.93);
          const suffix = doc.pages.length > 1 ? `-${slug(page.label)}` : '';
          zipFiles[`${group}/${fileName(doc, ctx, suffix)}.${png ? 'png' : 'jpg'}`] = [new Uint8Array(await img.arrayBuffer()), { level: 0 }];
        }
        if (doc.id === 'ficha') ficha = await fichaLeve(canvas);
        if (!planned.has(page.id)) console.warn('página fora do plano de impressão:', page.id);
        if (a4) {
          rendered.set(page.id, { page, data: canvas.toDataURL('image/jpeg', 0.92) });
        } else {
          // Peça pequena: vira imagem agora e o canvas é liberado (não depende de memória de vídeo até montar a folha).
          const blob = await toBlob(canvas, page.shape ? 'image/png' : 'image/jpeg', page.shape ? undefined : 0.95);
          rendered.set(page.id, { page, img: await loadImg(URL.createObjectURL(blob)) });
        }
        canvas.width = 0;
        tick();
      }
    }
  }

  // Adotado com data de nascimento: também a certidão de nascimento (mesma arte, com a data de nascimento).
  if (hasBothDates(ctx.pet)) {
    const page = DOCS.certidao.pages[0];
    const nasc = { ...ctx, pet: { ...ctx.pet, origin: 'nascimento' as const, date: ctx.pet.birthDate } };
    const canvas = await renderPageChecked(DOCS.certidao, 0, nasc, 2);
    whiteUnder(canvas);
    const img = await toBlob(canvas, 'image/jpeg', 0.93);
    zipFiles[`Documentos/${fileName({ ...DOCS.certidao, file: 'Certidao-de-Nascimento-do-{nome}' }, ctx)}.jpg`] = [new Uint8Array(await img.arrayBuffer()), { level: 0 }];
    rendered.set('certidao-nascimento-extra', { page, data: canvas.toDataURL('image/jpeg', 0.92) });
    canvas.width = 0;
  }

  const name = fileName({ ...DOCS.rg, file: '{nome}' }, ctx);
  const pdf = await sheetsToPdf(composeSheets(KIT_PLAN, rendered, tick));
  const bonusPdf = await sheetsToPdf(composeSheets(BONUS_PLAN, rendered, tick));
  rendered.forEach((r) => {
    if (r.img?.src.startsWith('blob:')) URL.revokeObjectURL(r.img.src);
  });
  tick();
  const zip = zipSync(zipFiles);
  tick();
  tick();

  const files: PackageFile[] = [
    { name: 'kit.pdf', label: `Kit-Identidade-Pet-${name}.pdf`, kind: 'kit-pdf', blob: pdf, type: 'application/pdf' },
    { name: 'bonus.pdf', label: `Bonus-${name}.pdf`, kind: 'bonus-pdf', blob: bonusPdf, type: 'application/pdf' },
    { name: 'imagens.zip', label: `Imagens-${name}.zip`, kind: 'zip', blob: new Blob([zip as BlobPart], { type: 'application/zip' }), type: 'application/zip' },
  ];
  if (ficha) files.push({ name: 'ficha.jpg', label: `Identidade-${name}.jpg`, kind: 'ficha', blob: ficha, type: 'image/jpeg' });
  return files;
}
