import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const SITE_URL = 'https://efecto-agency.com';

function upsertMeta(selector, attrName, attrValue, content) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(selector, rel, href, extraAttrs = {}) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    Object.entries(extraAttrs).forEach(([k, v]) => el.setAttribute(k, v));
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function usePageSEO() {
  const { pathname } = useLocation();
  const { lang, langMeta, t } = useLanguage();

  useEffect(() => {
    const seoMap = t.seo || {};
    const routeSeo = seoMap[pathname] || seoMap['*'] || seoMap['/'];
    if (!routeSeo) return;

    const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
    const canonicalUrl = `${SITE_URL}${cleanPath === '/' ? '/' : cleanPath}`;

    document.title = routeSeo.title;
    document.documentElement.lang = lang;

    upsertMeta('meta[name="title"]', 'name', 'title', routeSeo.title);
    upsertMeta('meta[name="description"]', 'name', 'description', routeSeo.description);

    upsertLink('link[rel="canonical"]', 'canonical', canonicalUrl);

    // Open Graph
    upsertMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    upsertMeta('meta[property="og:title"]', 'property', 'og:title', routeSeo.title);
    upsertMeta('meta[property="og:description"]', 'property', 'og:description', routeSeo.description);
    upsertMeta('meta[property="og:image"]', 'property', 'og:image', routeSeo.image);
    upsertMeta('meta[property="og:image:secure_url"]', 'property', 'og:image:secure_url', routeSeo.image);
    upsertMeta('meta[property="og:locale"]', 'property', 'og:locale', langMeta.ogLocale);

    // Twitter / X
    upsertMeta('meta[name="twitter:url"]', 'name', 'twitter:url', canonicalUrl);
    upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', routeSeo.title);
    upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', routeSeo.description);
    upsertMeta('meta[name="twitter:image"]', 'name', 'twitter:image', routeSeo.image);
  }, [pathname, lang, langMeta, t]);
}
