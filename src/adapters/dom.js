// SPDX-License-Identifier: LicenseRef-AutoTheme-Proprietary-2.0
/*
 * Copyright (c) 2026 Omid Teimory. All Rights Reserved.
 *
 * PROPRIETARY SOURCE-AVAILABLE SOFTWARE — NOT OPEN SOURCE.
 * Permission to view, clone, or compile this file is granted strictly on the
 * condition precedent of full compliance with the root ./LICENSE file.
 * Copying snippets, modifying, creating derivative works, redistributing,
 * commercial/SaaS use, and AI/ML training (reserved under EU Directive
 * 2019/790 Art. 4(3) and § 42h(6) Austrian UrhG) are strictly prohibited.
 * Removal or alteration of this notice violates 17 U.S.C. § 1202 and § 90d UrhG.
 */

/**
 * AutoTheme DOM Adapter.
 * Handles adding/removing CSS classes on DOM elements.
 * Used by the observer for class-based themes (Tailwind, Bootstrap).
 *
 * @module adapters/dom
 */

/**
 * Remove the previous classes and add the next classes on a DOM element.
 * Splits class strings by whitespace. Handles empty/null strings safely.
 *
 * @param {HTMLElement} el - Target DOM element
 * @param {string} previousClasses - Space-separated class string to remove
 * @param {string} nextClasses - Space-separated class string to add
 */
export function applyClasses(el, previousClasses, nextClasses) {
  // Only process if it's an actual string (ignores inline style objects)
  if (previousClasses && typeof previousClasses === 'string') {
    const toRemove = previousClasses.split(/\s+/).filter(Boolean);
    if (toRemove.length > 0) {
      el.classList.remove(...toRemove);
    }
  }

  // Only process if it's an actual string
  if (nextClasses && typeof nextClasses === 'string') {
    const toAdd = nextClasses.split(/\s+/).filter(Boolean);
    if (toAdd.length > 0) {
      el.classList.add(...toAdd);
    }
  }
}
