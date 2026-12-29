type Child = Node | string | null | false;

/** Maakt een element. Tekst wordt altijd als tekst geplaatst, dus invoer van gebruikers kan geen HTML worden. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children.filter((c): c is Node | string => c !== null && c !== false));
  return element;
}
