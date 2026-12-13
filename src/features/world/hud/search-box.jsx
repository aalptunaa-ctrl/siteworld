/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

"use client";

import { Search, X } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";

import { cn, shortUrl } from "@/lib/utils";
import { useWorldStore } from "@/stores/world-store";

import { searchNodes } from "../filters.js";
import { pageTypeLabels } from "../labels.js";
import { useWorldData } from "../world-context";
import { useT } from "@/i18n/ui";

/**
 * Combobox search over page titles, URLs, page types and districts.
 * Choosing a result selects the building and flies the camera to it.
 * Keyboard: ↑/↓ to move, Enter to choose, Escape to clear; "/" focuses it.
 */
export function SearchBox({ inputRef }) {
  const t = useT();
  const lookup = useWorldData();
  const query = useWorldStore((s) => s.searchQuery);
  const setQuery = useWorldStore((s) => s.setSearchQuery);
  const select = useWorldStore((s) => s.selectBuilding);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const localRef = useRef(null);
  const ref = inputRef ?? localRef;

  const results = useMemo(
    () => searchNodes(lookup.graph.nodes, query, lookup.graphDistrictById),
    [lookup, query],
  );

  const choose = (node) => {
    select(`b:${node.id}`);
    setOpen(false);
    ref.current?.blur();
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (event.key === "Enter" && results[active]) {
      event.preventDefault();
      choose(results[active]);
    } else if (event.key === "Escape") {
      event.stopPropagation();
      if (query) setQuery("");
      else ref.current?.blur();
      setOpen(false);
    }
  };

  const showList = open && query.trim().length > 0;

  return (
    <div className="relative w-full">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400"
      />
      <input
        ref={ref}
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
        aria-label={t("Search pages")}
        placeholder={t("Search pages, URLs, districts…")}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKeyDown}
        className="glass h-10 w-full rounded-sm border border-line-strong pr-9 pl-9 text-sm text-ink-50 placeholder:text-ink-400 focus-visible:border-electric-400 focus-visible:ring-3 focus-visible:ring-electric-500/25 focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {query ? (
        <button
          type="button"
          aria-label={t("Clear search")}
          onClick={() => {
            setQuery("");
            ref.current?.focus();
          }}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-xs p-1 text-ink-400 hover:text-ink-50"
        >
          <X className="size-4" />
        </button>
      ) : (
        <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-xs border border-line-strong px-1.5 font-mono text-[10px] text-ink-400 sm:block">
          /
        </kbd>
      )}
      {showList ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={t("Matching pages")}
          className="glass-strong absolute inset-x-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-md border border-line-strong p-1 shadow-lg"
        >
          {results.length === 0 ? (
            <li
              className="px-3 py-3 text-sm text-ink-400"
              role="option"
              aria-selected="false"
              aria-disabled="true"
            >
              {t("No pages match “{q}”. Try a title, a URL path like /blog, or a district name.", {
                q: query.trim(),
              })}
            </li>
          ) : (
            results.map((node, i) => (
              <li
                key={node.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(node)}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  "flex cursor-pointer flex-col rounded-sm px-3 py-2",
                  i === active ? "bg-night-700" : "hover:bg-night-800",
                )}
              >
                <span className="truncate text-sm text-ink-50">{node.title ?? t("Untitled page")}</span>
                <span className="flex gap-2 text-xs text-ink-400">
                  <span>{t(pageTypeLabels[node.pageType])}</span>
                  <span className="truncate font-mono text-cyan-300/80">{shortUrl(node.url, 36)}</span>
                </span>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
