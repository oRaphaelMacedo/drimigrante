/**
 * Parceiros com link no site.
 *
 * Carreira em TI: consultoria para profissionais de TI que vêm trabalhar na
 * Europa (projeto ConsultoriaTI, publicado em ti.drimigrante.com). As UTMs
 * fazem o contato aparecer na planilha da consultoria com a origem
 * "drimigrante".
 */

export const IT_CAREER_LINK = {
  url: 'https://ti.drimigrante.com/',
  label: 'Trabalhe com TI na Europa',
  /** Rótulo curto para a faixa de telas em que o menu fica apertado. */
  shortLabel: 'TI na Europa',
  badge: 'Novo',
} as const

/** Onde o link aparece; vai para o analytics e para a `utm_content`. */
export type PartnerLinkPosition = 'header' | 'header_menu'

/** Link do parceiro com as UTMs da posição. */
export function itCareerHref(position: PartnerLinkPosition): string {
  const url = new URL(IT_CAREER_LINK.url)
  url.searchParams.set('utm_source', 'drimigrante')
  url.searchParams.set('utm_medium', 'menu')
  url.searchParams.set('utm_campaign', 'aba-ti')
  url.searchParams.set('utm_content', position)
  return url.toString()
}
