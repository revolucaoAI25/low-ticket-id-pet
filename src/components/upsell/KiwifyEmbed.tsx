'use client';

import { useEffect, useRef } from 'react';

/**
 * Insere o código de upsell de 1 clique da Kiwify (HTML + <script>).
 * Scripts colados via innerHTML não rodam; por isso cada <script> é recriado.
 * Os textos do "sim" e do "não" são trocados aqui; o redirecionamento continua sendo o da Kiwify.
 */
export function KiwifyEmbed({
  html,
  label,
  accept,
  decline,
  onAccept,
  onDecline,
}: {
  html: string;
  label: string;
  accept?: string;
  decline?: string;
  onAccept?: () => void;
  onDecline?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef({ onAccept, onDecline });
  cb.current = { onAccept, onDecline };

  useEffect(() => {
    const el = ref.current;
    if (!el || !html) return;
    el.innerHTML = html;
    const sim = el.querySelector<HTMLElement>('[id^="kiwify-upsell-trigger"]');
    const nao = el.querySelector<HTMLElement>('[id^="kiwify-upsell-cancel-trigger"]');
    if (sim && accept) sim.textContent = accept;
    if (nao && decline) nao.textContent = decline;
    if (nao) {
      nao.setAttribute('role', 'button');
      nao.tabIndex = 0;
    }
    el.querySelectorAll('script').forEach((old) => {
      // O script da Kiwify só pode carregar uma vez por página (carregar de novo dá erro).
      const src = old.getAttribute('src');
      if (src && document.querySelector(`script[data-kiwify-loaded="${src}"]`)) return old.remove();
      const s = document.createElement('script');
      for (const a of Array.from(old.attributes)) s.setAttribute(a.name, a.value);
      s.text = old.text;
      if (src) s.setAttribute('data-kiwify-loaded', src);
      old.replaceWith(s);
    });
    const click = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('[id^="kiwify-upsell-cancel-trigger"]')) cb.current.onDecline?.();
      else if (t.closest('[id^="kiwify-upsell-trigger"]')) cb.current.onAccept?.();
    };
    el.addEventListener('click', click, true);
    return () => {
      el.removeEventListener('click', click, true);
      el.innerHTML = '';
    };
  }, [html, accept, decline]);

  if (!html)
    return (
      <div className="rounded-2xl border-2 border-dashed border-linha bg-areia/60 p-4 text-center text-sm font-bold text-cacau/60">
        Botão da Kiwify ({label}) entra aqui: cole o código em src/config/upsell.ts
      </div>
    );
  return <div ref={ref} className="kiwify-upsell w-full" />;
}
