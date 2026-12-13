/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Preference bootstrap shared by the server layout and client hooks. Plain
 * module (no "use client"): the root layout inlines the script string.
 *
 * Before first paint it sets on <html>:
 * - data-theme: stored choice, else the OS preference
 * - data-locale and lang: the landing page's language (`/` English, `/tr`
 *   Turkish — and remembered), else the stored choice, else English
 */
export const THEME_STORAGE_KEY = "sw-theme";
export const LOCALE_STORAGE_KEY = "sw-locale";

export const THEME_INIT_SCRIPT = `(function(){var d=document.documentElement;try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"}d.setAttribute("data-theme",t)}catch(e){d.setAttribute("data-theme","dark")}try{var p=location.pathname,l;if(p==="/tr"||p.indexOf("/tr/")===0){l="tr"}else if(p==="/"){l="en"}if(l){localStorage.setItem("${LOCALE_STORAGE_KEY}",l)}else{l=localStorage.getItem("${LOCALE_STORAGE_KEY}")==="tr"?"tr":"en"}d.setAttribute("data-locale",l);d.lang=l}catch(e){d.setAttribute("data-locale","en")}})();`;
