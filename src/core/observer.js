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
 * AutoTheme DOM Observer.
 * Continuously applies the active theme to a target DOM element
 * using setInterval and visibilitychange events.
 *
 * @module core/observer
 */

import { auto, compile } from './engine.js';
import { applyClasses } from '../adapters/dom.js';


/**
 * Start observing time changes and automatically apply the matching theme
 * to a DOM element. Returns a controller object to stop the observer.
 *
 * @param {object} config - Observer configuration
 * @param {HTMLElement | string} config.target - Target element or CSS selector
 * @param {Array<import('../types/index.js').AutoRule>} config.rules - Array of rules
 * @param {string} [config.fallback=''] - Default class string when no rule matches
 * @param {number} [config.interval=60000] - Re-evaluation interval in ms (default 60s)
 * @returns {{ stop: () => void }} Controller with a `stop()` method to tear down
 *
 * @example
 * const observer = observe({
 *   target: document.documentElement,
 *   rules: [
 *     { time: 6,  style: 'light-theme' },
 *     { time: 18, style: 'dark-theme' },
 *   ],
 *   fallback: 'light-theme',
 * });
 *
 * // Later, to clean up:
 * observer.stop();
 */
export function observe(config) {


  const {
    target,
    rules,
    fallback = '',
    interval = 60000,
  } = config;

  const el = typeof target === 'string'
    ? (typeof document !== 'undefined' ? document.querySelector(target) : null)
    : target;

  if (!el) {
    console.warn('[autotheme] observe(): target element not found.');
    return { stop() {} };
  }

  const compiledRules = compile(rules);
  let previousStyle = '';

  /**
   * Evaluate rules and apply the result to the target element.
   */
  function tick() {
    const nextStyle = auto(compiledRules, fallback);

    // Only mutate DOM if the style actually changed
    if (nextStyle !== previousStyle) {
      if (typeof nextStyle === 'string') {
        applyClasses(el, previousStyle, nextStyle);
      } else if (typeof nextStyle === 'object' && nextStyle !== null) {
        // Inline style object mode
        // Remove previous inline styles
        if (typeof previousStyle === 'object' && previousStyle !== null) {
          for (const key of Object.keys(previousStyle)) {
            if (key.startsWith('--')) {
              el.style.removeProperty(key);
            } else {
              el.style[key] = '';
            }
          }
        }
        for (const [key, value] of Object.entries(nextStyle)) {
          if (key.startsWith('--')) {
            el.style.setProperty(key, value);
          } else {
            el.style[key] = value;
          }
        }
      }
      previousStyle = nextStyle;
    }
  }

  // Initial evaluation
  tick();

  // Sync to the next boundary to prevent timer drift
  let intervalId;
  const msUntilNext = interval - (Date.now() % interval);
  const timeoutId = setTimeout(() => {
    tick();
    intervalId = setInterval(tick, interval);
  }, msUntilNext);

  // Re-evaluate when the user returns to the tab
  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      tick();
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibility);
  }

  return {
    stop() {
      clearTimeout(timeoutId);
      if (intervalId) clearInterval(intervalId);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
      
      // Clean DOM Teardown
      if (typeof previousStyle === 'string' && previousStyle) {
        applyClasses(el, previousStyle, '');
      } else if (typeof previousStyle === 'object' && previousStyle !== null) {
        for (const key of Object.keys(previousStyle)) {
          if (key.startsWith('--')) {
            el.style.removeProperty(key);
          } else {
            el.style[key] = '';
          }
        }
      }
    },
  };
}
