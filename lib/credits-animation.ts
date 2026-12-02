export type AnimationContext = {
  cardOpened: boolean;
  reducedMotion: boolean;
  tabHidden: boolean;
  textFieldFocused: boolean;
};

// Requirement 4.3 and 4.4: when the attention animation may run.
export function canAnimate(ctx: AnimationContext): boolean {
  return (
    !ctx.cardOpened &&
    !ctx.reducedMotion &&
    !ctx.tabHidden &&
    !ctx.textFieldFocused
  );
}

export function isTextField(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (el as HTMLInputElement).type;
    return !["button", "submit", "checkbox", "radio", "reset", "image"].includes(
      type,
    );
  }
  return (el as HTMLElement).isContentEditable === true;
}
