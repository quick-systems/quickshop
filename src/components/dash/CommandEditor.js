"use client";

import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowDown, faArrowUp, faChevronDown, faListUl, faPlus, faTerminal, faTrash } from "@fortawesome/free-solid-svg-icons";
import { focusRing, iconButton, iconDangerButton, smallButton } from "@/components/dash/ui";
import { useT } from "@/components/i18n/I18nProvider";
import { intlLocale } from "@/lib/i18n";
import { COMMAND_PRESETS, COMMAND_VARIABLES, commandIssues, commandRows, commandTokens, joinCommands, previewParts } from "@/lib/product-commands";
import { PRODUCT_LIMITS } from "@/lib/product-input";

let nextKey = 0;
const rowKey = () => `cmd-${++nextKey}`;

export function makeCommandRow(text = "") {
    return { key: rowKey(), text };
}

export function createCommandRows(action) {
    return commandRows(action).map((text) => makeCommandRow(text));
}

export function commandRowsAction(rows) {
    return joinCommands(rows.map((row) => row.text));
}

export function firstCommandProblem(rows) {
    for (const row of rows) {
        const issue = commandIssues(row.text);
        if (issue.error) return { key: row.key, error: issue.error };
    }
    return null;
}

const SHARED_TEXT = "block w-full whitespace-pre-wrap [overflow-wrap:anywhere] px-3 py-2.5 font-mono text-[13px] leading-6 tracking-normal";
const TOKEN_KNOWN = "rounded-[4px] bg-purple-500/20 text-purple-200 shadow-[0_0_0_1px_rgba(168,85,247,0.45)]";
const TOKEN_UNKNOWN = "rounded-[4px] bg-amber-500/10 text-amber-200 shadow-[0_0_0_1px_rgba(245,158,11,0.4)]";

const PRESET_GROUPS = COMMAND_PRESETS.reduce((groups, preset) => {
    const group = groups.find((entry) => entry.name === preset.group);
    if (group) group.presets.push(preset);
    else groups.push({ name: preset.group, presets: [preset] });
    return groups;
}, []);

function variableQuery(text, caret) {
    const before = text.slice(0, caret);
    const match = /\{([A-Za-z_]{0,12})$/.exec(before);
    if (!match) return null;
    return { start: match.index, query: match[1].toLowerCase() };
}

function matchingVariables(query) {
    if (!query) return COMMAND_VARIABLES;
    const starts = COMMAND_VARIABLES.filter((variable) => variable.name.startsWith(query) || variable.label.toLowerCase().startsWith(query));
    const contains = COMMAND_VARIABLES.filter((variable) => !starts.includes(variable) && variable.name.includes(query));
    return [...starts, ...contains];
}

function Highlighted({ text }) {
    return (
        <>
            {commandTokens(text).map((part, index) =>
                part.variable ? (
                    <span key={index} className={part.known ? TOKEN_KNOWN : TOKEN_UNKNOWN}>{part.text}</span>
                ) : (
                    <Fragment key={index}>{part.text}</Fragment>
                )
            )}
            {"​"}
        </>
    );
}

function Preview({ text, examples }) {
    const t = useT();
    const parts = previewParts(text, examples);
    return (
        <p className="mt-1.5 flex min-w-0 items-start gap-2 pl-1 font-mono text-[11px] leading-5 text-white/40">
            <span className="shrink-0 select-none text-purple-400/60" aria-hidden="true">&rarr;</span>
            <span className="sr-only">{`${t("Runs as:")} `}</span>
            <span className="min-w-0 [overflow-wrap:anywhere]">
                {parts.map((part, index) =>
                    part.variable ? (
                        <span key={index} className="text-purple-300">{part.text}</span>
                    ) : (
                        <Fragment key={index}>{part.text}</Fragment>
                    )
                )}
            </span>
        </p>
    );
}

function MenuButton({ label, icon, open, onOpenChange, children, menuLabel, wide = false, disabled = false }) {
    const wrap = useRef(null);
    const trigger = useRef(null);
    const menu = useRef(null);
    const menuId = useId();

    const latest = useRef(onOpenChange);
    useEffect(() => {
        latest.current = onOpenChange;
    });

    useEffect(() => {
        if (!open) return;
        menu.current?.querySelector('[role="menuitem"]:not([disabled])')?.focus();
        const onDoc = (event) => {
            if (wrap.current && !wrap.current.contains(event.target)) latest.current(false);
        };
        document.addEventListener("mousedown", onDoc);
        return () => document.removeEventListener("mousedown", onDoc);
    }, [open]);

    const onKeyDown = (event) => {
        const items = [...(menu.current?.querySelectorAll('[role="menuitem"]:not([disabled])') ?? [])];
        const index = items.indexOf(document.activeElement);
        if (event.key === "ArrowDown") {
            event.preventDefault();
            items[(index + 1) % items.length]?.focus();
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            items[(index - 1 + items.length) % items.length]?.focus();
        } else if (event.key === "Home") {
            event.preventDefault();
            items[0]?.focus();
        } else if (event.key === "End") {
            event.preventDefault();
            items[items.length - 1]?.focus();
        } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            onOpenChange(false);
            trigger.current?.focus();
        } else if (event.key === "Tab") {
            onOpenChange(false);
        }
    };

    return (
        <div ref={wrap} className="relative">
            <button
                ref={trigger}
                type="button"
                disabled={disabled}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                onClick={() => onOpenChange(!open)}
                onKeyDown={(event) => {
                    if (event.key === "ArrowDown" && !open) {
                        event.preventDefault();
                        onOpenChange(true);
                    }
                }}
                className={smallButton}
            >
                <FontAwesomeIcon icon={icon} className="text-[10px] text-purple-400" />
                {label}
                <FontAwesomeIcon icon={faChevronDown} className={`text-[9px] text-white/40 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
            </button>
            {open && (
                <div
                    ref={menu}
                    id={menuId}
                    role="menu"
                    aria-label={menuLabel}
                    onKeyDown={onKeyDown}
                    className={`qs-pop absolute right-0 z-40 mt-2 max-h-[min(26rem,70vh)] overflow-y-auto rounded-2xl border border-white/[0.08] qs-surface p-1.5 shadow-2xl shadow-black/60 ${wide ? "w-[min(24rem,calc(100vw-2rem))]" : "w-[min(20rem,calc(100vw-2rem))]"}`}
                >
                    {children}
                </div>
            )}
        </div>
    );
}

function VariableOption({ variable, example, active = false }) {
    const t = useT();
    return (
        <div className="flex w-full items-start justify-between gap-3">
            <span className="min-w-0">
                <span className={`font-mono text-xs font-bold ${active ? "text-purple-200" : "text-purple-300"}`}>{`{${variable.name}}`}</span>
                <span className="mt-0.5 block text-xs font-medium text-white/50">{t(variable.description)}</span>
            </span>
            <span className="max-w-[45%] shrink-0 truncate pt-px font-mono text-[11px] text-white/35">{example}</span>
        </div>
    );
}

export default function CommandEditor({ rows, onChange, examples, error, describedBy }) {
    const t = useT();
    const baseId = useId();
    const inputs = useRef(new Map());
    const pending = useRef(null);
    const [lastKey, setLastKey] = useState(null);
    const [focusedKey, setFocusedKey] = useState(null);
    const [menu, setMenu] = useState(null);
    const [suggest, setSuggest] = useState(null);
    const suggestList = useRef(null);
    const keyboardMove = useRef(false);
    // Arrow keys move the highlight; keep the highlighted variable in view inside the list.
    useEffect(() => {
        if (!keyboardMove.current) return;
        keyboardMove.current = false;
        suggestList.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
    }, [suggest?.key, suggest?.active]);

    const total = useMemo(() => commandRowsAction(rows).length, [rows]);
    const count = rows.filter((row) => row.text.trim()).length;
    const full = rows.length >= PRODUCT_LIMITS.commands;
    const over = total > PRODUCT_LIMITS.action;

    useLayoutEffect(() => {
        for (const element of inputs.current.values()) {
            element.style.height = "auto";
            element.style.height = `${element.scrollHeight}px`;
        }
        const next = pending.current;
        if (!next) return;
        pending.current = null;
        const element = inputs.current.get(next.key);
        if (!element) return;
        element.focus();
        element.setSelectionRange(next.start, next.end);
    }, [rows]);

    useEffect(() => {
        const resize = () => {
            for (const element of inputs.current.values()) {
                element.style.height = "auto";
                element.style.height = `${element.scrollHeight}px`;
            }
        };
        window.addEventListener("resize", resize);
        return () => window.removeEventListener("resize", resize);
    }, []);

    const setRef = useCallback((key) => (element) => {
        if (element) inputs.current.set(key, element);
        else inputs.current.delete(key);
    }, []);

    const focusRow = (key, start, end = start) => {
        pending.current = { key, start, end };
    };

    const setText = (key, text, caret) => {
        onChange(rows.map((row) => (row.key === key ? { ...row, text } : row)));
        if (caret !== undefined) focusRow(key, caret);
    };

    const targetRow = () => rows.find((row) => row.key === lastKey) ?? rows[rows.length - 1];

    const insertVariable = (name, key = targetRow()?.key, range = null) => {
        const row = rows.find((entry) => entry.key === key);
        if (!row) return;
        const element = inputs.current.get(key);
        const token = `{${name}}`;
        const start = range?.start ?? element?.selectionStart ?? row.text.length;
        const end = range?.end ?? element?.selectionEnd ?? start;
        setText(key, `${row.text.slice(0, start)}${token}${row.text.slice(end)}`, start + token.length);
        setSuggest(null);
    };

    const insertPreset = (preset) => {
        const target = targetRow();
        const reuse = target && !target.text.trim() ? target : rows.find((row) => !row.text.trim());
        const at = preset.select ? preset.command.indexOf(preset.select) : -1;
        const selection = at >= 0 ? [at, at + preset.select.length] : [preset.command.length, preset.command.length];
        if (reuse) {
            onChange(rows.map((row) => (row.key === reuse.key ? { ...row, text: preset.command } : row)));
            focusRow(reuse.key, ...selection);
        } else {
            if (full) return;
            const added = makeCommandRow(preset.command);
            const index = target ? rows.findIndex((row) => row.key === target.key) + 1 : rows.length;
            onChange([...rows.slice(0, index), added, ...rows.slice(index)]);
            focusRow(added.key, ...selection);
        }
        setMenu(null);
    };

    const addRow = (afterKey = null, text = "") => {
        if (full) return null;
        const added = makeCommandRow(text);
        const index = afterKey ? rows.findIndex((row) => row.key === afterKey) + 1 : rows.length;
        onChange([...rows.slice(0, index), added, ...rows.slice(index)]);
        focusRow(added.key, 0);
        return added;
    };

    const removeRow = (key) => {
        const index = rows.findIndex((row) => row.key === key);
        if (rows.length === 1) {
            onChange([{ ...rows[0], text: "" }]);
            focusRow(rows[0].key, 0);
            return;
        }
        const next = rows.filter((row) => row.key !== key);
        onChange(next);
        const neighbour = next[Math.max(0, index - 1)];
        if (neighbour) focusRow(neighbour.key, neighbour.text.length);
        if (suggest?.key === key) setSuggest(null);
    };

    const moveRow = (key, delta) => {
        const index = rows.findIndex((row) => row.key === key);
        const target = index + delta;
        if (index < 0 || target < 0 || target >= rows.length) return;
        const next = [...rows];
        [next[index], next[target]] = [next[target], next[index]];
        onChange(next);
        const element = inputs.current.get(key);
        focusRow(key, element?.selectionStart ?? 0, element?.selectionEnd ?? 0);
    };

    const updateSuggest = (key, text, caret) => {
        const found = variableQuery(text, caret);
        if (!found) {
            setSuggest(null);
            return;
        }
        const options = matchingVariables(found.query);
        if (!options.length) {
            setSuggest(null);
            return;
        }
        setSuggest((current) => ({
            key,
            start: found.start,
            end: caret,
            options,
            active: current?.key === key ? Math.min(current.active, options.length - 1) : 0,
        }));
    };

    const onRowChange = (row, event) => {
        const text = event.target.value.replace(/\r?\n/g, " ");
        setText(row.key, text);
        updateSuggest(row.key, text, event.target.selectionStart ?? text.length);
    };

    const onRowKeyDown = (row, index, event) => {
        if (event.nativeEvent.isComposing) return;
        const open = suggest?.key === row.key;
        if (open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            const step = event.key === "ArrowDown" ? 1 : -1;
            keyboardMove.current = true;
            setSuggest({ ...suggest, active: (suggest.active + step + suggest.options.length) % suggest.options.length });
            return;
        }
        if (open && (event.key === "Enter" || event.key === "Tab")) {
            event.preventDefault();
            insertVariable(suggest.options[suggest.active].name, row.key, { start: suggest.start, end: suggest.end });
            return;
        }
        if (open && event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            setSuggest(null);
            return;
        }
        if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
            event.preventDefault();
            moveRow(row.key, event.key === "ArrowUp" ? -1 : 1);
            return;
        }
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
            return;
        }
        if (event.key === "Enter") {
            event.preventDefault();
            if (full) return;
            const element = event.currentTarget;
            const caret = element.selectionStart ?? row.text.length;
            const end = element.selectionEnd ?? caret;
            const added = makeCommandRow(row.text.slice(end).trimStart());
            const next = [...rows];
            next[index] = { ...row, text: row.text.slice(0, caret).trimEnd() };
            next.splice(index + 1, 0, added);
            onChange(next);
            focusRow(added.key, 0);
            return;
        }
        if (event.key === "Backspace" && !row.text && rows.length > 1) {
            event.preventDefault();
            removeRow(row.key);
        }
    };

    const onRowPaste = (row, index, event) => {
        const pasted = event.clipboardData?.getData("text") ?? "";
        if (!/[\r\n]/.test(pasted)) return;
        event.preventDefault();
        const lines = pasted.split(/\r\n|\r|\n/).map((line) => line.trim()).filter(Boolean);
        if (!lines.length) return;
        const element = event.currentTarget;
        const start = element.selectionStart ?? row.text.length;
        const end = element.selectionEnd ?? start;
        const before = row.text.slice(0, start);
        const after = row.text.slice(end);
        const room = PRODUCT_LIMITS.commands - rows.length;
        const extra = lines.slice(1, 1 + Math.max(0, room));
        if (!extra.length) {
            setText(row.key, `${before}${lines[0]}${after}`, before.length + lines[0].length);
            return;
        }
        const added = extra.map((line) => makeCommandRow(line));
        const last = added[added.length - 1];
        last.text = `${last.text}${after}`;
        const next = [...rows];
        next[index] = { ...row, text: `${before}${lines[0]}` };
        next.splice(index + 1, 0, ...added);
        onChange(next);
        focusRow(last.key, last.text.length - after.length);
    };

    const target = rows.find((row) => row.key === lastKey);
    const targetIndex = target ? rows.indexOf(target) : rows.length - 1;

    return (
        <div>
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <p id={`${baseId}-label`} className="text-sm font-bold text-white">{t("Commands")}</p>
                    <p className="mt-1 font-mono text-[10px] tracking-[0.14em] text-white/35">
                        {t("{count} OF {max}", { count, max: PRODUCT_LIMITS.commands })}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <MenuButton
                        label={t("Variables")}
                        icon={faTerminal}
                        menuLabel={t("Insert a variable")}
                        open={menu === "variables"}
                        onOpenChange={(open) => setMenu(open ? "variables" : null)}
                        wide
                    >
                        <p className="px-2.5 pb-2 pt-1.5 font-mono text-[10px] tracking-[0.14em] text-white/35">
                            {t("INSERT INTO COMMAND {number}", { number: String(targetIndex + 1).padStart(2, "0") })}
                        </p>
                        {COMMAND_VARIABLES.map((variable) => (
                            <button
                                key={variable.name}
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                    setMenu(null);
                                    insertVariable(variable.name);
                                }}
                                className={`w-full cursor-pointer rounded-xl px-2.5 py-2 text-left transition-colors duration-150 hover:bg-white/5 focus:bg-purple/15 ${focusRing}`}
                            >
                                <VariableOption variable={variable} example={examples?.[variable.name] ?? variable.example} />
                            </button>
                        ))}
                        <p className="px-2.5 pb-1 pt-2 text-[11px] font-medium text-white/35">
                            {t("Tip: type {brace} in a command to pick one without leaving the keyboard.", { brace: <span className="font-mono text-purple-300">{"{"}</span> })}
                        </p>
                    </MenuButton>
                    <MenuButton
                        label={t("Presets")}
                        icon={faListUl}
                        menuLabel={t("Insert a preset command")}
                        open={menu === "presets"}
                        onOpenChange={(open) => setMenu(open ? "presets" : null)}
                        wide
                    >
                        {PRESET_GROUPS.map((group) => (
                            <div key={group.name} role="group" aria-label={t(group.name)} className="pb-1">
                                <p className="px-2.5 pb-1.5 pt-2 font-mono text-[10px] tracking-[0.14em] text-white/35">{t(group.name).toLocaleUpperCase(intlLocale(t.lang))}</p>
                                {group.presets.map((preset) => (
                                    <button
                                        key={preset.id}
                                        type="button"
                                        role="menuitem"
                                        disabled={full && !rows.some((row) => !row.text.trim())}
                                        onClick={() => insertPreset(preset)}
                                        className={`w-full cursor-pointer rounded-xl px-2.5 py-2 text-left transition-colors duration-150 hover:bg-white/5 focus:bg-purple/15 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
                                    >
                                        <span className="flex items-center justify-between gap-3">
                                            <span className="text-xs font-bold text-white">{t(preset.label)}</span>
                                            <span className="shrink-0 rounded-full border border-white/[0.08] px-2 py-px text-[10px] font-bold text-white/45">{preset.plugin}</span>
                                        </span>
                                        <span className="mt-1 block truncate font-mono text-[11px] text-white/45">
                                            <Highlighted text={preset.command} />
                                        </span>
                                    </button>
                                ))}
                            </div>
                        ))}
                    </MenuButton>
                </div>
            </div>

            <ol className="mt-3 flex flex-col gap-3" aria-labelledby={`${baseId}-label`}>
                {rows.map((row, index) => {
                    const issue = commandIssues(row.text);
                    const inputId = `${baseId}-row-${index}`;
                    const issueId = `${inputId}-issue`;
                    const listId = `${inputId}-variables`;
                    const open = suggest?.key === row.key;
                    const focused = focusedKey === row.key;
                    return (
                        <li key={row.key} className="group/row">
                            <div className="flex items-start gap-2">
                                <span className="w-6 shrink-0 select-none pt-3 text-right font-mono text-[10px] tracking-wider text-white/30" aria-hidden="true">
                                    {String(index + 1).padStart(2, "0")}
                                </span>
                                <div className="relative min-w-0 flex-1">
                                    <div
                                        className={`relative rounded-xl border bg-white/5 transition-colors duration-200 ${
                                            issue.error ? "border-red-500/50" : focused ? "border-purple-500/60 ring-2 ring-purple-500/20" : "border-white/[0.08] hover:border-white/20"
                                        }`}
                                    >
                                        <div aria-hidden="true" className={`${SHARED_TEXT} pointer-events-none absolute inset-0 overflow-hidden text-white/90`}>
                                            <Highlighted text={row.text} />
                                        </div>
                                        <textarea
                                            ref={setRef(row.key)}
                                            id={inputId}
                                            rows={1}
                                            value={row.text}
                                            maxLength={PRODUCT_LIMITS.action}
                                            placeholder={index === 0 ? "lp user {player} parent add vip" : t("Another command")}
                                            spellCheck={false}
                                            autoCapitalize="off"
                                            autoComplete="off"
                                            autoCorrect="off"
                                            aria-label={t("Command {number} of {total}", { number: index + 1, total: rows.length })}
                                            aria-invalid={Boolean(issue.error)}
                                            aria-describedby={[issue.error || issue.warning ? issueId : null, describedBy].filter(Boolean).join(" ") || undefined}
                                            aria-autocomplete="list"
                                            aria-controls={open ? listId : undefined}
                                            aria-activedescendant={open ? `${listId}-${suggest.active}` : undefined}
                                            onChange={(event) => onRowChange(row, event)}
                                            onKeyDown={(event) => onRowKeyDown(row, index, event)}
                                            onPaste={(event) => onRowPaste(row, index, event)}
                                            onFocus={() => {
                                                setLastKey(row.key);
                                                setFocusedKey(row.key);
                                            }}
                                            onBlur={() => {
                                                setFocusedKey((current) => (current === row.key ? null : current));
                                                if (open) setSuggest(null);
                                            }}
                                            onClick={(event) => updateSuggest(row.key, row.text, event.currentTarget.selectionStart ?? 0)}
                                            className={`${SHARED_TEXT} relative resize-none overflow-hidden bg-transparent text-transparent caret-white outline-none placeholder:text-white/25 selection:bg-purple-500/35`}
                                        />
                                    </div>

                                    {open && (
                                        <ul
                                            ref={suggestList}
                                            id={listId}
                                            role="listbox"
                                            aria-label={t("Variables")}
                                            className="qs-pop absolute left-0 right-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-white/[0.08] qs-surface p-1 shadow-2xl shadow-black/60 sm:right-auto sm:w-80"
                                        >
                                            {suggest.options.map((variable, optionIndex) => (
                                                <li
                                                    key={variable.name}
                                                    id={`${listId}-${optionIndex}`}
                                                    role="option"
                                                    aria-selected={optionIndex === suggest.active}
                                                    onMouseDown={(event) => {
                                                        event.preventDefault();
                                                        insertVariable(variable.name, row.key, { start: suggest.start, end: suggest.end });
                                                    }}
                                                    onMouseEnter={() => setSuggest({ ...suggest, active: optionIndex })}
                                                    className={`cursor-pointer rounded-lg px-2.5 py-2 transition-colors duration-100 ${optionIndex === suggest.active ? "bg-purple/20" : ""}`}
                                                >
                                                    <VariableOption variable={variable} example={examples?.[variable.name] ?? variable.example} active={optionIndex === suggest.active} />
                                                </li>
                                            ))}
                                            <li role="presentation" className="px-2.5 pb-1 pt-1.5 text-[10px] font-medium text-white/30">
                                                {t("{enter} to insert, {esc} to close", { enter: <span className="font-mono">Enter</span>, esc: <span className="font-mono">Esc</span> })}
                                            </li>
                                        </ul>
                                    )}

                                    {row.text.trim() && !issue.error && <Preview text={row.text} examples={examples} />}
                                    {issue.error && (
                                        <p id={issueId} className="qs-fade mt-1.5 flex flex-wrap items-center gap-2 pl-1 text-xs font-medium text-red-400">
                                            {t(issue.error)}.
                                            {issue.fix !== undefined && (
                                                <button
                                                    type="button"
                                                    onClick={() => setText(row.key, issue.fix, issue.fix.length)}
                                                    className={`cursor-pointer rounded-md border border-red-500/30 px-1.5 py-px text-[11px] font-bold text-red-300 transition-colors duration-150 hover:border-red-400/60 hover:text-red-200 ${focusRing}`}
                                                >
                                                    {t("Remove the /")}
                                                </button>
                                            )}
                                        </p>
                                    )}
                                    {!issue.error && issue.warning && (
                                        <p id={issueId} className="qs-fade mt-1 pl-1 text-xs font-medium text-amber-300/80">{t.api(issue.warning)}.</p>
                                    )}
                                </div>
                                <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                                    <div className="hidden gap-1 sm:flex">
                                        <button type="button" onClick={() => moveRow(row.key, -1)} disabled={index === 0} aria-label={t("Move command {number} up", { number: index + 1 })} title={t("Move up (Alt+Up)")} className={iconButton}>
                                            <FontAwesomeIcon icon={faArrowUp} className="text-[11px]" />
                                        </button>
                                        <button type="button" onClick={() => moveRow(row.key, 1)} disabled={index === rows.length - 1} aria-label={t("Move command {number} down", { number: index + 1 })} title={t("Move down (Alt+Down)")} className={iconButton}>
                                            <FontAwesomeIcon icon={faArrowDown} className="text-[11px]" />
                                        </button>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => removeRow(row.key)}
                                        disabled={rows.length === 1 && !row.text}
                                        aria-label={t("Remove command {number}", { number: index + 1 })}
                                        title={t("Remove command")}
                                        className={iconDangerButton}
                                    >
                                        <FontAwesomeIcon icon={faTrash} className="text-[11px]" />
                                    </button>
                                </div>
                            </div>
                            {rows.length > 1 && (
                                <div className="mt-1 flex gap-1 pl-8 sm:hidden">
                                    <button type="button" onClick={() => moveRow(row.key, -1)} disabled={index === 0} aria-label={t("Move command {number} up", { number: index + 1 })} className={`${iconButton} h-7 w-7`}>
                                        <FontAwesomeIcon icon={faArrowUp} className="text-[10px]" />
                                    </button>
                                    <button type="button" onClick={() => moveRow(row.key, 1)} disabled={index === rows.length - 1} aria-label={t("Move command {number} down", { number: index + 1 })} className={`${iconButton} h-7 w-7`}>
                                        <FontAwesomeIcon icon={faArrowDown} className="text-[10px]" />
                                    </button>
                                </div>
                            )}
                        </li>
                    );
                })}
            </ol>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 pl-8">
                <button type="button" onClick={() => addRow(rows[rows.length - 1]?.key ?? null)} disabled={full} className={smallButton}>
                    <FontAwesomeIcon icon={faPlus} className="text-[10px] text-purple-400" />
                    {t("Add command")}
                </button>
                <span className={`font-mono text-[11px] tabular-nums ${over ? "text-red-400" : "text-white/35"}`} aria-live="polite">
                    {total} / {PRODUCT_LIMITS.action}
                </span>
            </div>

            {error && (
                <p role="alert" className="qs-fade mt-2 pl-8 text-xs font-medium text-red-400">{error}</p>
            )}
        </div>
    );
}
