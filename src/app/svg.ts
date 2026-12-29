const NS = 'http://www.w3.org/2000/svg';

export function s(tag: string, attributes: Record<string, string | number>, text = ''): SVGElement {
  const element = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  element.textContent = text;
  return element;
}

/** Tekent opnieuw zodra de beschikbare breedte verandert. */
export function onWidth(host: Element, draw: (width: number) => void) {
  let width = 0;
  new ResizeObserver(([entry]) => {
    const next = Math.floor(entry!.contentRect.width);
    if (next > 100 && next !== width) draw((width = next));
  }).observe(host);
}

/** Eenvoudig lijnicoon van 24 bij 24. */
export function lineIcon(path: string): Node {
  const svg = s('svg', { viewBox: '0 0 24 24', class: 'line-icon', 'aria-hidden': 'true' });
  svg.append(s('path', { d: path }));
  return svg;
}
