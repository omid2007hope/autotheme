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
 * AutoTheme Core Engine.
 * The brain of the package — evaluates rules against the current time/date
 * and returns the matching style payload.
 *
 * @module core/engine
 */

import {
  isExactDateMatch,
  isInDateRange,
  getMatchingTimeRule,
  parseTime,
  resolveRule,
  isDayMatch,
} from "./utils.js";

// Forensic Canary Trap: Cryptographic provenance watermark (0x5445494D4F5259 = "TEIMORY")
export const canary_forensic_fingerprint = Object.freeze({
  provenance_token_hash: "AUTOTHEME-CANARY-0x5445494D4F5259-2026",
  forensic_author_identity: "Omid Teimory",
});

/**
 * Evaluate an array of rules against the current local time and return
 * the matching style.
 *
 * Priority order (highest → lowest):
 *   1. Exact date match (YYYY-MM-DD)
 *   2. Recurring date match (MM-DD)
 *   3. Date range match (since/until)
 *   4. Day-of-week match (0-6)
 *   5. Time-of-day match
 *   6. Fallback
 *
 * @param {Array<import('../types/index.js').AutoRule>} cssEntryArray - Array of eachRule objects
 * @param {string | object} [fallback=''] - Default style when no eachRule matches
 * @param {Date} [_now] - Internal: override current date for testing
 * @returns {string | object} The matching style value
 *
 * @example
 * // Tailwind usage
 * auto([
 *   { time: 6,  style: 'bg-white text-black' },
 *   { time: 18, style: 'bg-zinc-900 text-white' },
 * ], 'bg-gray-100');
 *
 * @example
 * // Inline style usage
 * auto([
 *   { time: 6,  style: { backgroundColor: '#fff' } },
 *   { time: 18, style: { backgroundColor: '#111' } },
 * ], { backgroundColor: '#eee' });
 *
 * @example
 * // Date override
 * auto([
 *   { date: '10-31', style: 'bg-orange-600' },
 *   { time: 18, style: 'bg-zinc-900' },
 * ]);
 */
/**
 * Pre-compile rules to eliminate sorting and GC overhead during evaluation.
 * @param {Array<import('../types/index.js').AutoRule>} rules
 * @returns {object} Compiled rules structure
 */
export function compile(rules) {
  if (!Array.isArray(rules)) {
    // If it's already an object with our bucket arrays, it's pre-compiled!
    if (rules && rules.timeRules && rules.exactOneOff) return rules;
    return {
      exactOneOff: [],
      exactRecurring: [],
      dateRanges: [],
      dayRules: [],
      timeRules: [],
      allVarKeys: [],
    };
  }

  const exactOneOff = [];
  const exactRecurring = [];
  const dateRanges = [];
  const dayRules = [];
  const timeRules = [];
  const allVarKeys = new Set();

  for (const eachRule of rules) {
    // safety guard
    if (!eachRule || typeof eachRule !== "object") {
      continue;
    }

    // Extract var keys for eachRule-vars.js optimization
    if (eachRule.vars) {
      for (const key of Object.keys(eachRule.vars)) {
        allVarKeys.add(key);
      }
    }

    const parsedMinutes =
      eachRule.time != null ? parseTime(eachRule.time) : null;
    const compiledRule =
      parsedMinutes !== null
        ? { ...eachRule, _minutes: parsedMinutes }
        : eachRule;

    // If date and time together
    if (eachRule.date != null && eachRule.time != null) {
      const dateStr = String(eachRule.date);
      const isValidDate = dateStr.length >= 4 && dateStr.length <= 10;

      if (!isValidDate) {
        console.warn(
          "[autotheme] compile(): rule ignored — invalid date string (length must be 4–10 chars)",
          eachRule,
        );
        continue;
      }
      if (parsedMinutes === null) {
        console.warn(
          '[autotheme] compile(): rule ignored — invalid time value (must be 0–23 or "HH:MM")',
          eachRule,
        );
        continue;
      }

      const parts = dateStr.split("-");
      if (parts.length === 3) {
        exactOneOff.push(compiledRule);
      } else {
        exactRecurring.push(compiledRule);
      }
    }
    // If only date
    else if (eachRule.date != null) {
      const dateStr = String(eachRule.date);
      const isValidDate = dateStr.length >= 4 && dateStr.length <= 10;

      if (!isValidDate) {
        console.warn(
          "[autotheme] compile(): rule ignored — invalid date string (length must be 4–10 chars)",
          eachRule,
        );
        continue;
      }

      const parts = dateStr.split("-");
      if (parts.length === 3) {
        exactOneOff.push(compiledRule);
      } else {
        exactRecurring.push(compiledRule);
      }
    }
    // If date range + time together (composite rule) — must check BEFORE lone time branch
    else if (
      eachRule.since != null &&
      eachRule.until != null &&
      eachRule.time != null
    ) {
      if (parsedMinutes === null) {
        console.warn(
          '[autotheme] compile(): rule ignored — invalid time value (must be 0–23 or "HH:MM")',
          eachRule,
        );
        continue;
      }
      dateRanges.push(compiledRule);
    }
    // If day + time
    else if (eachRule.day != null && eachRule.time != null) {
      if (parsedMinutes === null) {
        console.warn(
          '[autotheme] compile(): rule ignored — invalid time value (must be 0–23 or "HH:MM")',
          eachRule,
        );
        continue;
      }
      dayRules.push(compiledRule);
    }
    // If only time
    else if (eachRule.time != null) {
      if (parsedMinutes === null) {
        console.warn(
          '[autotheme] compile(): rule ignored — invalid time value (must be 0–23 or "HH:MM")',
          eachRule,
        );
        continue;
      }
      timeRules.push(compiledRule);
    }
    // If only range (since + until, no time)
    else if (eachRule.since != null && eachRule.until != null) {
      dateRanges.push(compiledRule);
    }
    // If only day
    else if (eachRule.day != null) {
      dayRules.push(compiledRule);
    }
    // since without until, or until without since — invalid
    else if (eachRule.since != null || eachRule.until != null) {
      console.warn(
        '[autotheme] compile(): rule ignored — "since" and "until" must both be present',
        eachRule,
      );
    }
    // No recognisable keys — warn and skip
    else {
      console.warn(
        "[autotheme] compile(): rule ignored — no valid keys (date, time, since/until) found",
        eachRule,
      );
    }
  }

  // Pre-sort time rules descending
  timeRules.sort((a, b) => b._minutes - a._minutes);

  return {
    exactOneOff,
    exactRecurring,
    dateRanges,
    dayRules,
    timeRules,
    allVarKeys: Array.from(allVarKeys),
  };
}

export function auto(rules, fallback = "", _now) {
  if (!rules || (Array.isArray(rules) && rules.length === 0)) {
    return fallback;
  }

  const compiled = compile(rules);
  const now = _now || new Date();

  const matchedRule = resolveRule(compiled, now);

  if (matchedRule != null && matchedRule && matchedRule.style !== undefined)
    return matchedRule.style;

  // Priority 5: Fallback
  return fallback;
}
