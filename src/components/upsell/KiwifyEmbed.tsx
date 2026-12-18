'use client';

import { useEffect, useRef } from 'react';

/**
 * Insere o código de upsell de 1 clique da Kiwify (HTML + <script>).
 * Scripts colados via innerHTML não rodam; por isso cada <script> é recriado.
 */
export function KiwifyEmbed({ html, label }: { html: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !html) return;
    el.innerHTML = html;
    el.querySelectorAll('script').forEach((old) => {
      const s = document.createElement('script');
      for (const a of Array.from(old.attributes)) s.setAttribute(a.name, a.value);
      s.text = old.text;
      old.replaceWith(s);
    });
    return () => {
      el.innerHTML = '';
    };
  }, [html]);

  if (!html)
    return (
      <div className="rounded-2xl border-2 border-dashed border-linha bg-areia/60 p-4 text-center text-sm font-bold text-cacau/60">
        Botão da Kiwify ({label}) entra aqui: cole o código em src/config/upsell.ts
      </div>
    );
  return <div ref={ref} className="kiwify-upsell w-full" />;
}
