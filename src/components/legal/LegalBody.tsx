import { useTranslation } from 'react-i18next';
import {
  type LegalDoc,
  type LegalLang,
  LEGAL_DRAFT_LABEL,
  LEGAL_VERSION_DATE,
} from '@/lib/legalContent';

const langToLocale: Record<LegalLang, string> = {
  nl: 'nl-BE',
  en: 'en-GB',
  fr: 'fr-BE',
};

/**
 * Gemeenschappelijke renderer voor de juridische pagina's.
 * Toont een duidelijk "ontwerp"-label zolang de teksten niet juridisch nagekeken zijn.
 */
export function LegalBody({ doc }: { doc: Record<LegalLang, LegalDoc> }) {
  const { i18n } = useTranslation();
  const lang = (['nl', 'en', 'fr'] as LegalLang[]).includes(i18n.language as LegalLang)
    ? (i18n.language as LegalLang)
    : 'nl';
  const content = doc[lang];

  return (
    <article className="max-w-4xl mx-auto prose prose-invert prose-headings:text-foreground prose-p:text-muted-foreground prose-li:text-muted-foreground prose-strong:text-foreground">
      <div
        role="note"
        className="not-prose mb-8 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-foreground"
      >
        {LEGAL_DRAFT_LABEL[lang]}
      </div>

      <h1 className="text-3xl font-bold text-foreground mb-4">{content.title}</h1>

      <p className="text-sm text-muted-foreground mb-8">
        {lang === 'nl' && 'Versiedatum: '}
        {lang === 'en' && 'Version date: '}
        {lang === 'fr' && 'Date de version : '}
        {content.versionDate ?? LEGAL_VERSION_DATE}
      </p>

      {content.sections.map((section) => (
        <section key={section.h} className="mb-8">
          <h2 className="text-xl font-semibold text-foreground mb-4">{section.h}</h2>
          {section.blocks.map((block, i) => {
            if (block.kind === 'p') {
              return (
                <p key={i} className="mb-4">
                  {block.text}
                </p>
              );
            }
            if (block.kind === 'list') {
              return (
                <ul key={i} className="list-disc pl-6 space-y-2 mb-4">
                  {block.items.map((item, j) => (
                    <li key={j}>{item}</li>
                  ))}
                </ul>
              );
            }
            return (
              <div key={i} className="overflow-x-auto mb-4">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-border">
                      {block.head.map((h, j) => (
                        <th key={j} className="text-left p-3 text-foreground">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, j) => (
                      <tr key={j} className="border-b border-border/50">
                        {row.map((cell, k) => (
                          <td key={k} className="p-3">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </section>
      ))}

      <section className="mt-12 p-6 bg-muted/30 rounded-lg">
        <h2 className="text-lg font-semibold text-foreground mb-2">
          {lang === 'nl' && 'Vragen?'}
          {lang === 'en' && 'Questions?'}
          {lang === 'fr' && 'Des questions ?'}
        </h2>
        <p className="text-muted-foreground">
          {lang === 'nl' && 'Neem contact op via '}
          {lang === 'en' && 'Contact us via '}
          {lang === 'fr' && 'Contactez-nous via '}
          privacy@apextracker.be.
        </p>
      </section>
    </article>
  );
}

export function legalVersionedDate(lang: string): string {
  const locale = langToLocale[lang as LegalLang] ?? 'nl-BE';
  return new Date('2026-10-01').toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
