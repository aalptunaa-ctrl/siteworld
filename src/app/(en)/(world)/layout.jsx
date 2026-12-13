/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * The 3D world and its HUD always use the dark tokens — the city has its
 * own day/night switch — whatever theme the content pages use.
 */
export default function WorldLayout({ children }) {
  return (
    <div data-theme="dark" className="contents">
      {children}
    </div>
  );
}
