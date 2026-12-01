import { isAdmin } from '@/lib/server/admin';
import { limpar } from '@/lib/server/limpeza';
import { json } from '@/lib/server/util';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** GET: mostra o que ocupa espaço e o que a limpeza apagaria (não apaga nada). POST: executa a limpeza. */
export async function GET() {
  if (!(await isAdmin())) return json({ error: 'unauthorized' }, 401);
  try {
    return json(await limpar(false));
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
}

export async function POST() {
  if (!(await isAdmin())) return json({ error: 'unauthorized' }, 401);
  try {
    return json(await limpar(true));
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
}
