import {
  createElement,
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  BookMarked,
  Maximize2,
  Minimize2,
  ImagePlus,
  PenLine,
  Archive,
  X,
} from "lucide";
const icons = {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  BookMarked,
  Maximize2,
  Minimize2,
  ImagePlus,
  PenLine,
  Archive,
  X,
};
export function icon(name) {
  return createElement(icons[name], { width: 18, height: 18, "stroke-width": 1.8, "aria-hidden": "true" });
}
for (const el of document.querySelectorAll("[data-icon]")) el.replaceWith(icon(el.dataset.icon));
