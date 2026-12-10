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
 * Pure date/time parsing helpers for the AutoTheme engine.
 * Zero dependencies — uses only the native Date API.
 *
 * @module core/utils
 */

/**
 * Check if the current environment is server-side (no `window`).
 * @returns {boolean}
 */
export function isSsr() {
  return typeof window === "undefined";
}

/**
 * Parse a date string into its numeric components.
 * Accepts "MM-DD" (recurring) or "YYYY-MM-DD" (one-off).
 *
 * @param {string} str - Date string in "MM-DD" or "YYYY-MM-DD" format
 * @returns {{ month: number, day: number, year?: number }} Parsed components (month is 1-based)
 */
export function parseDate(str) {
  if (str == null) return;
  const safeStr = typeof str === "string" ? str : String(str);
  const parts = safeStr.split("-");

  if (parts.length === 3) {
    return {
      year: parseInt(parts[0], 10),
      month: parseInt(parts[1], 10),
      day: parseInt(parts[2], 10),
    };
  }

  if (parts.length === 2) {
    return {
      month: parseInt(parts[0], 10),
      day: parseInt(parts[1], 10),
    };
  }

  return undefined;
}

const DAY_MAP = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6
};

/**
 * Check if a given Date matches a day-of-week rule.
 *
 * @param {{ day: number|string|(number|string)[] }} rule - Rule with a `day` field
 * @param {Date} now - The current date to evaluate against
 * @returns {boolean}
 */
export function isDayMatch(rule, now) {
  if (rule.day == null) return false;
  
  const currentDay = now.getDay();
  const days = Array.isArray(rule.day) ? rule.day : [rule.day];
  
  for (let d of days) {
    if (typeof d === 'string') {
      const parsed = DAY_MAP[d.toLowerCase()];
      if (parsed === currentDay) return true;
    } else if (typeof d === 'number') {
      if (d === currentDay) return true;
    }
  }
  
  return false;
}

/**
 * Check if a given Date matches an exact date rule.
 *
 * @param {{ date: string }} rule - Rule with a `date` field ("MM-DD" or "YYYY-MM-DD")
 * @param {Date} now - The current date to evaluate against
 * @returns {boolean}
 */
export function isExactDateMatch(rule, now) {
  const parsed = parseDate(rule.date);
  if (!parsed) return false;

  const month = now.getMonth() + 1;
  const day = now.getDate();

  if (parsed.year != null) {
    return (
      parsed.year === now.getFullYear() &&
      parsed.month === month &&
      parsed.day === day
    );
  }

  return parsed.month === month && parsed.day === day;
}

/**
 * Check if a given Date falls within a since/until date range.
 * Handles year-wrapping ranges (e.g., Dec 1 → Feb 28 for winter).
 *
 * @param {{ since: string, until: string }} rule - Rule with `since` and `until` fields
 * @param {Date} now - The current date to evaluate against
 * @returns {boolean}
 */
export function isInDateRange(rule, now) {
  const since = parseDate(rule.since);
  const until = parseDate(rule.until);
  if (!since || !until) return false;

  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();

  // If both rules have a year, do an absolute range check (YYYYMMDD)
  if (since.year != null && until.year != null) {
    const todayVal = year * 10000 + month * 100 + day;
    const sinceVal = since.year * 10000 + since.month * 100 + since.day;
    const untilVal = until.year * 10000 + until.month * 100 + until.day;

    return todayVal >= sinceVal && todayVal <= untilVal;
  }

  // Otherwise, fallback to annual recurrence (MMDD)
  const todayVal = month * 100 + day;
  const sinceVal = since.month * 100 + since.day;
  const untilVal = until.month * 100 + until.day;

  // Non-wrapping range (e.g., Jun 1 → Aug 31)
  if (sinceVal <= untilVal) {
    return todayVal >= sinceVal && todayVal <= untilVal;
  }

  // Wrapping range (e.g., Dec 1 → Feb 28)
  return todayVal >= sinceVal || todayVal <= untilVal;
}

/**
 * Parse a time value into total minutes from midnight.
 * @param {number|string} timeVal
 * @returns {number|null}
 */
export function parseTime(timeVal) {
  if (typeof timeVal === "number") {
    if (timeVal >= 0 && timeVal <= 23) {
      return timeVal * 60; // legacy hours
    }
  } else if (typeof timeVal === "string") {
    if (timeVal.includes(":")) {
      const parts = timeVal.split(":");
      const h = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      if (!isNaN(h) && !isNaN(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        return h * 60 + m;
      }
    } else {
      const h = parseInt(timeVal, 10);
      if (!isNaN(h) && h >= 0 && h <= 23) {
        return h * 60;
      }
    }
  }
  return null;
}

/**
 * Find the best matching time-of-day rule for the current time.
 * Assumes the `timeRules` array is already sorted descending by the compiler.
 *
 * @param {Array<{ _minutes: number, style: string | object }>} timeRules - Rules with `_minutes` fields
 * @param {number} totalMinutes - Current total minutes from midnight
 * @returns {{ _minutes: number, style: string | object } | null} The matching rule or null
 */
export function getMatchingTimeRule(timeRules, totalMinutes) {
  if (timeRules.length === 0) return null;

  for (const rule of timeRules) {
    if (totalMinutes >= rule._minutes) {
      return rule;
    }
  }

  // If no rule has a time ≤ the current hour, wrap around to the latest rule
  // (e.g., it's 2 AM and the last rule starts at 22:00 — that's still the active one)
  return timeRules[0];
}

/**
 * Resolves the highest priority matching rule for a given date and time.
 * @param {import('../types/index.js').CompiledRules} compiled - The compiled rules object
 * @param {Date} now - The current date
 * @returns {import('../types/index.js').AutoRule | null} The matched rule or null
 */
export function resolveRule(compiled, now) {
  const totalMinutes = now.getHours() * 60 + now.getMinutes();

  // Helper to evaluate time conditions for rules that matched a date condition.
  const evaluateTimeMatches = (matchedRules) => {
    if (!Array.isArray(matchedRules) || matchedRules.length === 0) return null;

    const hasTimeRule = matchedRules.some((r) => r.time != null);
    if (hasTimeRule) {
      const normalizedTimeRules = matchedRules.map((r) =>
        r.time != null ? r : { ...r, _minutes: 0 },
      );
      normalizedTimeRules.sort((a, b) => b._minutes - a._minutes);
      
      const earliestRule = normalizedTimeRules[normalizedTimeRules.length - 1];
      if (earliestRule._minutes > 0 && totalMinutes < earliestRule._minutes) {
        return null;
      }

      return getMatchingTimeRule(normalizedTimeRules, totalMinutes);
    }

    return matchedRules[0];
  };

  // Priority 1: One-off exact date (YYYY-MM-DD)
  const matchedOneOffs = compiled.exactOneOff.filter((r) =>
    isExactDateMatch(r, now),
  );
  const oneOffRule = evaluateTimeMatches(matchedOneOffs);
  if (oneOffRule != null) return oneOffRule;

  // Priority 2: Recurring exact date (MM-DD)
  const matchedRecurring = compiled.exactRecurring.filter((r) =>
    isExactDateMatch(r, now),
  );
  const recurringRule = evaluateTimeMatches(matchedRecurring);
  if (recurringRule != null) return recurringRule;

  // Priority 3: Date ranges (since/until)
  const matchedRanges = compiled.dateRanges.filter((r) =>
    isInDateRange(r, now),
  );
  const rangeRule = evaluateTimeMatches(matchedRanges);
  if (rangeRule != null) return rangeRule;

  // Priority 4: Day of week
  const matchedDays = compiled.dayRules.filter((r) =>
    isDayMatch(r, now),
  );
  const dayRule = evaluateTimeMatches(matchedDays);
  if (dayRule != null) return dayRule;

  // Priority 5: Time-of-day
  return getMatchingTimeRule(compiled.timeRules, totalMinutes);
}

