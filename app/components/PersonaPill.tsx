"use client";

import {
  useEffect,
  useId,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
} from "react";
import { actAs } from "../actions/act-as";
import { tMessage } from "../../lib/i18n/format";
import {
  filterPersonaOptions,
  personaFromOption,
  type Persona,
  type PersonaOption,
} from "../../lib/persona";
import DegreeChip from "./DegreeChip";
import { useT } from "./I18nProvider";
import styles from "./PersonaPill.module.css";

// Persona pill (Phase 8, requirements 3.3 and 6.1). Shows the current persona
// ("Alex · CE student", "GHOUL author") and opens the Act as list: a search
// box (combobox) over a listbox grouped into Students and Authors.
// Keyboard: arrows, Home/End and Enter pick; Escape closes and returns focus
// to the pill. The persona is stored and enforced on the server; this control
// only asks for the switch through the actAs Server Action.
export default function PersonaPill({
  persona,
  options,
  disabled = false,
}: {
  persona: Persona;
  options: readonly PersonaOption[];
  disabled?: boolean;
}) {
  const t = useT();
  const baseId = useId();
  const popoverId = `${baseId}-popover`;
  const listId = `${baseId}-list`;
  const optionId = (value: string) => `${baseId}-opt-${value}`;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Shows the chosen persona at once; the server render replaces it.
  const [shown, setShown] = useOptimistic(persona);

  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => filterPersonaOptions(options, query), [options, query]);
  const students = filtered.filter((o) => o.kind === "student");
  const authors = filtered.filter((o) => o.kind === "author");
  // Keyboard order follows the visual order: students, then authors.
  const flat = [...students, ...authors];
  const activeOption = flat[Math.min(active, flat.length - 1)];

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    function onPointerDown(event: PointerEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open || !activeOption) return;
    document
      .getElementById(`${baseId}-opt-${activeOption.value}`)
      ?.scrollIntoView?.({ block: "nearest" });
  }, [open, activeOption, baseId]);

  function openList() {
    setError(null);
    setQuery("");
    const current = options.findIndex((o) => o.value === persona.value);
    setActive(current >= 0 ? current : 0);
    setOpen(true);
  }

  function close(returnFocus: boolean) {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }

  function choose(option: PersonaOption | undefined) {
    if (!option) return;
    close(true);
    if (option.value === persona.value) return;
    startTransition(async () => {
      setShown(personaFromOption(option));
      const result = await actAs(option.value);
      if (!result.ok) setError(tMessage(t, result));
    });
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const last = flat.length - 1;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((i) => (i >= last ? 0 : i + 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        setActive((i) => (i <= 0 ? Math.max(last, 0) : i - 1));
        break;
      case "Home":
        if (!query) {
          event.preventDefault();
          setActive(0);
        }
        break;
      case "End":
        if (!query) {
          event.preventDefault();
          setActive(Math.max(last, 0));
        }
        break;
      case "Enter":
        event.preventDefault();
        choose(activeOption);
        break;
      case "Escape":
        event.preventDefault();
        close(true);
        break;
      case "Tab":
        close(false);
        break;
    }
  }

  function renderGroup(id: string, label: string, items: PersonaOption[], offset: number) {
    if (items.length === 0) return null;
    const groupLabelId = `${baseId}-${id}`;
    return (
      <li role="presentation" className={styles.groupItem}>
        <div id={groupLabelId} role="presentation" className={styles.groupLabel}>
          {label}
        </div>
        <ul role="group" aria-labelledby={groupLabelId} className={styles.group}>
          {items.map((o, i) => {
            const index = offset + i;
            const selected = o.value === persona.value;
            const isActive = activeOption?.value === o.value;
            return (
              <li
                key={o.value}
                id={optionId(o.value)}
                role="option"
                aria-selected={selected}
                className={`${styles.option} ${isActive ? styles.active : ""} ${
                  selected ? styles.selected : ""
                }`}
                // Keep focus in the search box, so the keyboard keeps working.
                onMouseDown={(e) => e.preventDefault()}
                onMouseMove={() => setActive(index)}
                onClick={() => choose(o)}
              >
                {o.kind === "student" && o.code ? (
                  // Degree chip (req 1.2); the name is written next to it.
                  <DegreeChip icon={o.icon} code={o.code} color={o.color} name={o.name} decorative />
                ) : (
                  <>
                    <span className={styles.swatch} style={{ background: o.color }} aria-hidden="true" />
                    <span className={styles.optionIcon} aria-hidden="true">
                      {o.icon}
                    </span>
                  </>
                )}
                <span className={styles.optionName}>{o.name}</span>
                <span className={styles.check} aria-hidden="true">
                  {selected ? "✓" : ""}
                </span>
              </li>
            );
          })}
        </ul>
      </li>
    );
  }

  const hint = t(`role.${shown.kind}.can`);
  const pillPrefix = t("persona.pillPrefix");

  return (
    <div ref={wrapRef} className={styles.wrap}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.pill}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        aria-busy={pending}
        // Tour anchor, and the role the tour follows (lib/tour.ts).
        data-tour="persona"
        data-persona-kind={shown.kind}
        title={`${pillPrefix} ${shown.label}`}
        disabled={disabled}
        onClick={() => (open ? close(false) : openList())}
      >
        {shown.color && (
          <span className={styles.swatch} style={{ background: shown.color }} aria-hidden="true" />
        )}
        <span className={styles.icon} aria-hidden="true">
          {shown.icon}
        </span>
        <span className={styles.srOnly}>{pillPrefix} </span>
        <span className={styles.label}>{shown.label}</span>
        {pending ? (
          <span className={styles.spinner} aria-hidden="true" />
        ) : (
          <span className={styles.caret} aria-hidden="true">
            ▾
          </span>
        )}
      </button>
      <span className={styles.srOnly} role="status">
        {pending ? t("actAs.switching") : ""}
      </span>
      {error && !open && (
        <span role="alert" className={styles.error}>
          {error}
        </span>
      )}
      {open && (
        <div id={popoverId} className={styles.popover}>
          <p className={styles.hint}>{hint}</p>
          <label htmlFor={`${baseId}-search`} className={styles.srOnly}>
            {t("persona.search")}
          </label>
          <input
            ref={inputRef}
            id={`${baseId}-search`}
            className={styles.search}
            type="search"
            role="combobox"
            autoComplete="off"
            spellCheck={false}
            placeholder={t("persona.searchPlaceholder")}
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeOption ? optionId(activeOption.value) : undefined}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKeyDown}
          />
          <ul id={listId} role="listbox" aria-label={t("actAs.label")} className={styles.list}>
            {renderGroup("students", t("persona.studentsGroup"), students, 0)}
            {renderGroup("authors", t("persona.authorsGroup"), authors, students.length)}
          </ul>
          {flat.length === 0 && <p className={styles.empty}>{t("persona.noMatch")}</p>}
        </div>
      )}
    </div>
  );
}
