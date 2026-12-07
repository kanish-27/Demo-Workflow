/**
 * Utilities for normalizing pasted DOIs/URLs and extracting real publication
 * metadata from CrossRef, OpenAlex, and DataCite APIs.
 */

const PATENT_REGEX = /^in[-/]|patent|\d{6}-\d{3}/i;

export function isPatentIdentifier(raw) {
  if (!raw) return false;
  const trimmed = raw.trim();
  return !extractDoi(trimmed) && PATENT_REGEX.test(trimmed);
}

/**
 * Extracts a normalized DOI (e.g. "10.1038/s41586-020-2649-2") from raw input,
 * doi: prefixes, https://doi.org/ URLs, publisher URLs, or citation text.
 */
export function extractDoi(raw) {
  if (!raw || typeof raw !== 'string') return null;
  let text = raw.trim();
  if (!text) return null;

  if (/10\.\d{4,9}%2f/i.test(text)) {
    try {
      text = decodeURIComponent(text);
    } catch {
      // Keep original text if URI decoding fails
    }
  }

  text = text
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim();

  const match = text.match(/10\.\d{4,9}\/[^\s"'?#]+/);
  if (!match) return null;

  let doi = match[0];
  let prev;
  do {
    prev = doi;
    doi = doi.replace(/[.,;:'"]+$/, '');
    if (doi.endsWith(')') && (doi.match(/\)/g)?.length || 0) > (doi.match(/\(/g)?.length || 0)) {
      doi = doi.slice(0, -1);
    }
    if (doi.endsWith(']') && (doi.match(/\]/g)?.length || 0) > (doi.match(/\[/g)?.length || 0)) {
      doi = doi.slice(0, -1);
    }
    if (doi.endsWith('>') && (doi.match(/>/g)?.length || 0) > (doi.match(/</g)?.length || 0)) {
      doi = doi.slice(0, -1);
    }
  } while (doi !== prev);

  if (!/^10\.\d{4,9}\/\S+$/.test(doi)) return null;
  return doi;
}

export function cleanMetadataText(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const withoutTags = raw
    .replace(/<\/?(?:br|p|div|li)\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '');
  let decoded = withoutTags;
  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.innerHTML = withoutTags;
    decoded = textarea.value;
  } else {
    decoded = withoutTags
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&nbsp;/gi, ' ')
      .replace(/&ndash;/gi, '\u2013')
      .replace(/&mdash;/gi, '\u2014')
      .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
  }
  return decoded.replace(/\s+/g, ' ').trim();
}

function classifyPublicationTier(type, venue) {
  const lowerType = (type || '').toLowerCase();
  const lowerVenue = (venue || '').toLowerCase();

  if (
    /proceedings-article|conference|book-chapter|book-section|book-part|monograph|edited-book|reference-entry|posted-content|preprint|report|dataset|dissertation|patent/i.test(
      lowerType
    )
  ) {
    return 'conf-chapter';
  }

  if (/journal-article|review-article|article/i.test(lowerType)) {
    return 'sci';
  }

  if (/\b(proceedings|conference|symposium|workshop|lecture notes)\b/i.test(lowerVenue)) {
    return 'conf-chapter';
  }

  return 'sci';
}

function formatAuthors(authorsList) {
  if (!Array.isArray(authorsList) || authorsList.length === 0) return '';
  const cleaned = authorsList.map((a) => cleanMetadataText(a)).filter(Boolean);
  if (cleaned.length === 0) return '';
  if (cleaned.length <= 3) return cleaned.join(', ');
  return `${cleaned.slice(0, 3).join(', ')} et al.`;
}

function formatVenue(containerTitle, publisher, year) {
  const main = cleanMetadataText(containerTitle);
  const pub = cleanMetadataText(publisher);
  const parts = [];

  if (main && pub && !main.toLowerCase().includes(pub.toLowerCase())) {
    parts.push(`${main} (${pub}${year ? ` · ${year}` : ''})`);
  } else if (main) {
    parts.push(year ? `${main} (${year})` : main);
  } else if (pub) {
    parts.push(year ? `${pub} (${year})` : pub);
  }

  return parts[0] || '';
}

async function fetchFromCrossRef(doi, signal) {
  const res = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    const err = new Error(`CrossRef HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const msg = data?.message;
  if (!msg) throw new Error('Empty CrossRef response');

  const baseTitle = cleanMetadataText(msg.title?.[0] || '');
  const subtitle = cleanMetadataText(msg.subtitle?.[0] || '');
  const title =
    baseTitle && subtitle && !baseTitle.toLowerCase().includes(subtitle.toLowerCase())
      ? `${baseTitle}: ${subtitle}`
      : baseTitle;

  const containerTitle = msg['container-title']?.[0] || msg['short-container-title']?.[0] || '';
  const publisher = msg.publisher || msg.institution?.[0]?.name || '';
  const year =
    msg.published?.['date-parts']?.[0]?.[0] ||
    msg['published-print']?.['date-parts']?.[0]?.[0] ||
    msg['published-online']?.['date-parts']?.[0]?.[0] ||
    msg.issued?.['date-parts']?.[0]?.[0] ||
    msg.created?.['date-parts']?.[0]?.[0] ||
    null;

  const venue = formatVenue(containerTitle, publisher, year);
  const authorNames = (msg.author || []).map((a) =>
    a.name ? a.name : [a.given, a.family].filter(Boolean).join(' ')
  );
  const pdfLink = (msg.link || []).find((l) => /pdf/i.test(l['content-type'] || ''))?.URL || '';

  return {
    doi: msg.DOI || doi,
    title,
    venue,
    category: classifyPublicationTier(msg.type, containerTitle || publisher),
    authors: formatAuthors(authorNames),
    year: year ? String(year) : '',
    sourceUrl: `https://doi.org/${msg.DOI || doi}`,
    pdfUrl: pdfLink,
    provider: 'CrossRef',
  };
}

async function fetchFromOpenAlex(doi, signal) {
  const url = `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}`;
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) {
    const err = new Error(`OpenAlex HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  if (!data) throw new Error('Empty OpenAlex response');

  const title = cleanMetadataText(data.title || data.display_name || '');
  const sourceName = data.primary_location?.source?.display_name || '';
  const hostOrg = data.primary_location?.source?.host_organization_name || '';
  const year = data.publication_year || null;
  const venue = formatVenue(sourceName, hostOrg, year);
  const authorNames = (data.authorships || []).map((a) => a.author?.display_name || '');
  const pdfUrl = data.best_oa_location?.pdf_url || data.open_access?.oa_url || '';

  return {
    doi,
    title,
    venue,
    category: classifyPublicationTier(data.type, sourceName),
    authors: formatAuthors(authorNames),
    year: year ? String(year) : '',
    sourceUrl: `https://doi.org/${doi}`,
    pdfUrl,
    provider: 'OpenAlex',
  };
}

async function fetchFromDataCite(doi, signal) {
  const url = `https://api.datacite.org/dois/${encodeURIComponent(doi)}`;
  const res = await fetch(url, { signal, headers: { Accept: 'application/vnd.api+json' } });
  if (!res.ok) {
    const err = new Error(`DataCite HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const attrs = data?.data?.attributes;
  if (!attrs) throw new Error('Empty DataCite response');

  const title = cleanMetadataText(attrs.titles?.[0]?.title || '');
  const containerTitle = attrs.container?.title || '';
  const publisher = attrs.publisher || '';
  const year = attrs.publicationYear || null;
  const venue = formatVenue(containerTitle, publisher, year) || 'DataCite Repository';
  const authorNames = (attrs.creators || []).map((c) =>
    c.name ? c.name : [c.givenName, c.familyName].filter(Boolean).join(' ')
  );

  return {
    doi: attrs.doi || doi,
    title,
    venue,
    category: classifyPublicationTier(attrs.types?.resourceTypeGeneral, containerTitle || publisher),
    authors: formatAuthors(authorNames),
    year: year ? String(year) : '',
    sourceUrl: `https://doi.org/${attrs.doi || doi}`,
    pdfUrl: '',
    provider: 'DataCite',
  };
}

/**
 * Resolves metadata for a DOI across CrossRef, OpenAlex, and DataCite.
 * Falls back or enriches if an earlier provider lacks a title or venue.
 */
export async function fetchDoiMetadata(rawInput, signal) {
  const doi = extractDoi(rawInput);
  if (!doi) {
    throw new Error('Invalid DOI format');
  }

  let best = null;
  let lastError = null;
  let hadNetworkFailure = false;

  const providers = [fetchFromCrossRef, fetchFromOpenAlex, fetchFromDataCite];

  for (const provider of providers) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    try {
      const result = await provider(doi, signal);
      if (!best) {
        best = result;
      } else {
        best = {
          ...best,
          title: best.title || result.title,
          venue: best.venue || result.venue,
          authors: best.authors || result.authors,
          year: best.year || result.year,
          pdfUrl: best.pdfUrl || result.pdfUrl,
        };
      }
      if (best.title && best.venue) {
        return best;
      }
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      lastError = err;
      if (!err?.status) {
        hadNetworkFailure = true;
      }
    }
  }

  if (best && (best.title || best.venue)) {
    return best;
  }

  if (hadNetworkFailure && !lastError?.status) {
    throw new Error(
      'Unable to reach CrossRef/OpenAlex/DataCite. Please check your network connection or enter the paper details manually.'
    );
  }

  throw new Error(
    `No published metadata found for DOI "${doi}" in CrossRef, OpenAlex, or DataCite. Please verify the DOI or enter the details manually.`
  );
}
