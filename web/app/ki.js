/** Freier Entwurf mit Claude. Der Schlüssel gehört dem Nutzer und bleibt auf diesem Gerät. */
import { SCHEMA, auftrag } from '../kern/entwurf.js';
export async function entwirf({ wunsch, cm, kat, frei, schluessel, melde }) {
  const { default: Anthropic } = await import('../fremd/anthropic.js');
  const client = new Anthropic({ apiKey: schluessel, dangerouslyAllowBrowser: true }), a = auftrag(wunsch, cm, kat, frei);
  try {
    const strom = client.beta.messages.stream({
      model: 'claude-opus-5-6', max_tokens: 64000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      system: a.system, messages: [{ role: 'user', content: a.text }],
    });
    let n = 0; strom.on('text', (t) => { n += t.length; melde?.(n); });
    const r = await strom.finalMessage();
    if (r.stop_reason === 'refusal') throw new Error('Diesen Wunsch kann Claude nicht umsetzen. Beschreib ihn anders.');
    if (r.stop_reason === 'max_tokens') throw new Error('Der Entwurf wurde zu lang. Versuch es etwas kleiner.');
    if (r.stop_reason === 'schema_enforcement_failed') throw new Error('Der Entwurf war unvollständig. Bitte noch einmal versuchen.');
    return JSON.parse(r.content.filter((b) => b.type === 'text').map((b) => b.text).join(''));
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error('Der Schlüssel stimmt nicht. Prüf ihn in den Einstellungen.');
    if (e instanceof Anthropic.PermissionDeniedError) throw new Error('Dieser Schlüssel darf das Modell nicht benutzen.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('Im Moment zu viele Anfragen. Versuch es in einer Minute wieder.');
    if (e instanceof Anthropic.APIConnectionError) throw new Error('Keine Verbindung ins Internet.');
    if (e instanceof Anthropic.APIError) throw new Error('Claude hat nicht geantwortet (' + (e.status || 'unbekannt') + ').');
    if (e instanceof SyntaxError) throw new Error('Der Entwurf war unvollständig. Bitte noch einmal versuchen.');
    throw e;
  }
}
