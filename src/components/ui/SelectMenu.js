"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";

import { Check, Chevron, menuOptionClass, menuPanelClass, useMenuLeave, useMenuPlace, usePresence } from "@/components/ui/menu";

const HEIGHT = 320;
// Letters typed this quickly one after another look for one word.
const TYPING_MS = 700;

const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * A select drawn by the site: a button with the chosen option and a list of the others. The keys are the ones of the
 * browser's own select: arrows, Home, End, letters, Enter, Space, Escape and Tab.
 *
 * options    [{ value, label, note, lang }]: note is a short tag after the label, lang the language the label is in
 * className  the look of the button; the caller owns it, so the control fits the bar or the form it stands in
 * width      the least width of the list; it is never narrower than the button
 */
export default function SelectMenu({ id, value, options, onChange, label, className = "", rootClassName = "", width = 180, align = "left", placement = "bottom" }) {
  const own = useId();
  const listId = `${own}-list`;
  const [open, setOpen] = useState(false);
  const [shown, closing] = usePresence(open);
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const listRef = useRef(null);
  const typed = useRef({ text: "", at: 0 });

  const selected = Math.max(0, options.findIndex((option) => option.value === value));
  const optionId = (index) => `${own}-${index}`;

  const show = () => {
    setActive(selected);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    buttonRef.current?.focus({ preventScroll: true });
  };
  const choose = (index) => {
    close();
    if (options[index] && index !== selected) onChange(options[index].value);
  };

  useMenuPlace({ shown, buttonRef, menuRef, onHidden: () => setOpen(false), width, height: HEIGHT, wide: true, align, placement });
  useMenuLeave({ open, rootRef, buttonRef, onLeave: () => setOpen(false) });

  useLayoutEffect(() => {
    if (!open) return;
    listRef.current?.focus({ preventScroll: true });
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [open]);

  useLayoutEffect(() => {
    if (open) document.getElementById(`${own}-${active}`)?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [open, own, active]);

  const find = (letter, now) => {
    const search = typed.current;
    search.text = now - search.at > TYPING_MS ? letter : search.text + letter;
    search.at = now;
    // The same letter again goes on to the next option that starts with it.
    const repeated = [...search.text].every((char) => char === search.text[0]);
    const text = plain(repeated ? search.text[0] : search.text);
    const from = repeated ? active + 1 : active;
    for (let step = 0; step < options.length; step += 1) {
      const index = (from + step) % options.length;
      if (plain(options[index].label).startsWith(text)) return setActive(index);
    }
  };

  const onListKey = (event) => {
    const last = options.length - 1;
    const target = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last }[event.key];
    const typing = event.timeStamp - typed.current.at < TYPING_MS;
    if (target !== undefined) {
      event.preventDefault();
      setActive(target);
    } else if (event.key === "Enter" || (event.key === " " && !typing)) {
      event.preventDefault();
      choose(active);
    } else if (event.key === "Tab") {
      // Focus goes back to the button first, so Tab moves on to the control after it.
      if (event.shiftKey) event.preventDefault();
      close();
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      find(event.key, event.timeStamp);
    }
  };

  const onButtonKey = (event) => {
    if (open || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
    event.preventDefault();
    show();
  };

  return (
    <div ref={rootRef} className={rootClassName}>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`${label}: ${options[selected]?.label ?? ""}`}
        onClick={() => (open ? close() : show())}
        onKeyDown={onButtonKey}
        className={`inline-flex cursor-pointer items-center justify-between gap-2 ${className}`}
      >
        <span className="flex min-w-0 items-baseline gap-2">
          <span lang={options[selected]?.lang} className="truncate">{options[selected]?.label}</span>
          {options[selected]?.note && <span className="shrink-0 text-xs font-semibold text-purple-300">{options[selected].note}</span>}
        </span>
        <Chevron open={open} />
      </button>

      {shown && (
        <div ref={menuRef} popover="manual" inert={closing || undefined} data-closing={closing || undefined} data-align={align} className={menuPanelClass}>
          <div
            ref={listRef}
            id={listId}
            role="listbox"
            tabIndex={-1}
            aria-label={label}
            aria-activedescendant={optionId(active)}
            onKeyDown={onListKey}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1 outline-none"
          >
            {options.map((option, index) => (
              <div key={option.value} id={optionId(index)} role="option" aria-selected={index === selected} onClick={() => choose(index)} className={menuOptionClass(index === selected, index === active)}>
                <span className="flex min-w-0 items-baseline gap-2">
                  <span lang={option.lang} className="truncate">{option.label}</span>
                  {option.note && <span className="shrink-0 text-xs font-semibold text-purple-300">{option.note}</span>}
                </span>
                {index === selected && <Check />}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
