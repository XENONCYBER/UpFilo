import type Quill from "quill";

import { getUserColor, getUserInitials } from "@/lib/user-colors";

const MAX_SUGGESTIONS = 8;

/** Finds `@Name` for each known name. Longest names win ("Ana Ruiz" over "Ana"). */
export function findMentions(text: string, names: string[]) {
  const sorted = [...new Set(names)]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  const lower = text.toLowerCase();
  const found: { index: number; length: number; name: string }[] = [];

  for (let at = lower.indexOf("@"); at !== -1; at = lower.indexOf("@", at + 1)) {
    // "me@site.com" is an address, not a mention.
    if (at > 0 && /[\p{L}\p{N}_]/u.test(text[at - 1])) continue;
    const name = sorted.find((candidate) => {
      const end = at + 1 + candidate.length;
      return (
        lower.startsWith(candidate.toLowerCase(), at + 1) &&
        !/[\p{L}\p{N}_]/u.test(text[end] ?? "")
      );
    });
    if (name) found.push({ index: at, length: name.length + 1, name });
  }
  return found;
}

/** The @-suggestion list for a Quill editor. */
export class MentionMenu {
  private menu: HTMLElement | null = null;
  private start = -1;
  private matches: string[] = [];
  private selected = 0;

  constructor(
    private quill: Quill,
    private names: string[] = []
  ) {
    quill.on("text-change", this.refresh);
    quill.on("selection-change", this.refresh);
  }

  get isOpen() {
    return this.menu !== null;
  }

  setNames(names: string[]) {
    this.names = names;
    if (this.isOpen) this.refresh();
  }

  refresh = () => {
    const range = this.quill.getSelection();
    if (!range || range.length > 0) return this.close();

    const before = this.quill.getText(0, range.index);
    const match = /(?:^|\s)@([^\s@]{0,40})$/.exec(before);
    if (!match) return this.close();

    const term = match[1].toLowerCase();
    this.start = range.index - match[1].length - 1;
    this.matches = this.names
      .filter((name) => name.toLowerCase().includes(term))
      .sort(
        (a, b) =>
          Number(b.toLowerCase().startsWith(term)) -
          Number(a.toLowerCase().startsWith(term))
      )
      .slice(0, MAX_SUGGESTIONS);
    if (this.matches.length === 0) return this.close();

    this.selected = Math.min(this.selected, this.matches.length - 1);
    this.render();
  };

  move(step: 1 | -1) {
    const count = this.matches.length;
    this.selected = (this.selected + step + count) % count;
    this.render();
  }

  choose(index = this.selected) {
    const name = this.matches[index];
    const range = this.quill.getSelection(true);
    if (!name || !range) return this.close();
    const { start } = this;
    this.close();
    this.quill.deleteText(start, range.index - start, "user");
    this.quill.insertText(start, `@${name} `, "user");
    this.quill.setSelection(start + name.length + 2, 0, "user");
  }

  close = () => {
    this.menu?.remove();
    this.menu = null;
    this.selected = 0;
  };

  destroy() {
    this.close();
    this.quill.off("text-change", this.refresh);
    this.quill.off("selection-change", this.refresh);
  }

  // Built from DOM nodes, never innerHTML: names are typed by other people.
  private render() {
    if (!this.menu) {
      this.menu = document.createElement("div");
      this.menu.setAttribute("role", "listbox");
      this.menu.setAttribute("aria-label", "People to mention");
      this.menu.className =
        "fixed z-50 max-h-72 w-60 overflow-y-auto rounded-lg bg-raised p-1 shadow-pop ring-1 ring-ink/10";
      document.body.appendChild(this.menu);
    }

    this.menu.replaceChildren(
      ...this.matches.map((name, index) => {
        const row = document.createElement("div");
        const active = index === this.selected;
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", String(active));
        row.className = `flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm font-medium sm:min-h-9 ${
          active ? "bg-brand-soft text-brand-deep" : "text-ink hover:bg-wash"
        }`;

        const avatar = document.createElement("span");
        avatar.className =
          "flex h-6 w-6 shrink-0 items-center justify-center rounded text-[0.625rem] font-bold text-white";
        avatar.style.backgroundColor = getUserColor(name);
        avatar.textContent = getUserInitials(name);

        const label = document.createElement("span");
        label.className = "truncate";
        label.textContent = name;

        row.append(avatar, label);
        // mousedown, so the editor keeps focus and its selection
        row.addEventListener("mousedown", (event) => {
          event.preventDefault();
          this.choose(index);
        });
        return row;
      })
    );

    const caret = this.quill.getBounds(this.start);
    const editor = this.quill.container.getBoundingClientRect();
    if (!caret) return;
    const { offsetHeight, offsetWidth } = this.menu;
    const above = editor.top + caret.top - offsetHeight - 6;
    const left = editor.left + caret.left;
    this.menu.style.top = `${above > 8 ? above : editor.top + caret.bottom + 6}px`;
    this.menu.style.left = `${Math.max(8, Math.min(left, window.innerWidth - offsetWidth - 8))}px`;
  }
}
