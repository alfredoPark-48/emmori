"use client";

import { useEffect, useId, useRef, useState } from "react";

interface Suggestion {
  text: string;
  main: string;
  secondary: string;
}

/**
 * The delivery address field, with suggestions from Google Places.
 *
 * Built as an ARIA combobox rather than a styled dropdown: the list is
 * reachable with the arrow keys, the active option is announced, and Escape
 * dismisses it. It stays an ordinary text input underneath, so an address
 * Google does not know can still be typed and submitted, and the field keeps
 * working if the suggestions service is unavailable.
 */
export function AddressAutocomplete() {
  const [value, setValue] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  // One token per address being entered: Google bills the keystrokes as a
  // single session rather than one search each. Minted on first use, never
  // during render: a random value in render is impure and breaks
  // prerendering.
  const session = useRef("");
  // Ignores a slow response that arrives after a newer one.
  const latest = useRef(0);
  // Choosing an option rewrites the field, which would otherwise look like
  // typing and search again, reopening the list over a settled address.
  const justChose = useRef(false);

  // Groups the requests for one address. Google only bills a session as a
  // single search when it ends in a Place Details call, which this field has
  // no reason to make: it uses the suggestion text and nothing else. So the
  // token does not lower the bill today; it is here for the day coordinates
  // or a broken-out address are needed.
  function sessionToken() {
    if (!session.current) session.current = crypto.randomUUID();
    return session.current;
  }

  useEffect(() => {
    if (justChose.current) {
      justChose.current = false;
      return;
    }

    const query = value.trim();
    // Clearing is handled where the text changes, so this effect only ever
    // fetches: setting state straight from an effect cascades renders.
    if (query.length < 3) return;

    // Wait for a pause in typing: fewer requests, and each one costs.
    const timer = setTimeout(async () => {
      const ticket = ++latest.current;
      try {
        const response = await fetch(
          `/api/places?q=${encodeURIComponent(query)}&session=${sessionToken()}`,
        );
        if (!response.ok) return;
        const body = (await response.json()) as { suggestions: Suggestion[] };
        if (ticket !== latest.current) return;
        setSuggestions(body.suggestions);
        setOpen(body.suggestions.length > 0);
        setActive(-1);
      } catch {
        // Suggestions are a convenience; typing still works without them.
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [value]);

  // A click anywhere else closes the list.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  function choose(suggestion: Suggestion) {
    justChose.current = true;
    setValue(suggestion.text);
    setOpen(false);
    setActive(-1);
    // That address is settled, so the next one starts its own session.
    session.current = "";
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || suggestions.length === 0) return;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => {
        const next = current + step;
        if (next < 0) return suggestions.length - 1;
        if (next >= suggestions.length) return 0;
        return next;
      });
    } else if (event.key === "Enter" && active >= 0) {
      // Only intercept Enter when an option is highlighted, so the form can
      // still be submitted from this field the rest of the time.
      event.preventDefault();
      choose(suggestions[active]);
    } else if (event.key === "Escape" && open) {
      // Only when the list is showing, and the event stops here: the modal
      // closes itself on Escape from a window listener, so letting this
      // through would discard the whole half-filled form. With the list
      // closed, Escape passes through and closes the modal as before.
      event.stopPropagation();
      setOpen(false);
      setActive(-1);
    }
  }

  const activeId = active >= 0 ? `${listId}-${active}` : undefined;

  return (
    <div className="address-combo" ref={wrapRef}>
      <input
        id="co-address"
        name="address"
        required
        autoComplete="off"
        placeholder="Calle, número, colonia, alcaldía/municipio"
        value={value}
        onChange={(event) => {
          const next = event.target.value;
          justChose.current = false;
          setValue(next);
          if (next.trim().length < 3) {
            setSuggestions([]);
            setOpen(false);
            setActive(-1);
          }
        }}
        onKeyDown={onKeyDown}
        onFocus={() => suggestions.length > 0 && setOpen(true)}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
      />
      {open && (
        <ul className="address-options" id={listId} role="listbox">
          {suggestions.map((suggestion, index) => (
            <li
              key={`${suggestion.text}-${index}`}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className={index === active ? "is-active" : undefined}
              // mousedown, not click: blur would close the list first.
              onMouseDown={(event) => {
                event.preventDefault();
                choose(suggestion);
              }}
              onMouseEnter={() => setActive(index)}
            >
              <b>{suggestion.main}</b>
              {suggestion.secondary && <small>{suggestion.secondary}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
