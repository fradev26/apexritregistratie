import { describe, it, expect } from "vitest";
import nl from "../locales/nl.json";
import en from "../locales/en.json";
import fr from "../locales/fr.json";
import * as fs from "fs";
import * as path from "path";

type TranslationObject = Record<string, unknown>;

const locales = {
  nl,
  en,
  fr,
} as const;

/**
 * Recursively extracts all keys from a nested object with their full path
 * e.g., { common: { loading: "..." } } → ["common.loading"]
 */
function getAllKeys(obj: TranslationObject, prefix = ""): string[] {
  const keys: string[] = [];

  for (const key in obj) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    const value = obj[key];

    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      keys.push(...getAllKeys(value as TranslationObject, fullKey));
    } else {
      keys.push(fullKey);
    }
  }

  return keys;
}

/**
 * Finds keys that exist in base but not in compare
 */
function findMissingKeys(base: string[], compare: string[]): string[] {
  const compareSet = new Set(compare);
  return base.filter((key) => !compareSet.has(key));
}

/**
 * Detects duplicate top-level keys in raw JSON content
 * JSON.parse silently overwrites duplicates, so we need to parse manually
 */
function findDuplicateNamespaces(content: string): string[] {
  const duplicates: string[] = [];
  const seenKeys = new Map<string, number>();

  // Match top-level keys (keys that appear right after opening brace or comma at root level)
  const keyRegex = /^\s*"([^"]+)"\s*:/gm;
  let match;

  // Track brace depth to only catch top-level keys
  let depth = 0;
  let lastIndex = 0;

  for (let i = 0; i < content.length; i++) {
    if (content[i] === "{") depth++;
    else if (content[i] === "}") depth--;

    // Reset regex when we're at depth 1 (inside root object)
    if (depth === 1 && content[i] === '"') {
      // Find the key
      const restOfLine = content.substring(i);
      const keyMatch = restOfLine.match(/^"([^"]+)"\s*:/);

      if (keyMatch) {
        const key = keyMatch[1];
        const lineNumber = content.substring(0, i).split("\n").length;

        if (seenKeys.has(key)) {
          duplicates.push(
            `"${key}" (first at line ${seenKeys.get(key)}, duplicate at line ${lineNumber})`
          );
        } else {
          seenKeys.set(key, lineNumber);
        }

        // Skip past this key
        i += keyMatch[0].length;
      }
    }
  }

  return duplicates;
}

describe("i18n Translation Files", () => {
  const nlKeys = getAllKeys(nl);
  const enKeys = getAllKeys(en);
  const frKeys = getAllKeys(fr);

  describe("Key Synchronization", () => {
    it("should have all NL keys present in EN", () => {
      const missing = findMissingKeys(nlKeys, enKeys);

      if (missing.length > 0) {
        throw new Error(
          `Missing ${missing.length} key(s) in EN:\n${missing.map((k) => `  → ${k}`).join("\n")}`
        );
      }

      expect(missing).toHaveLength(0);
    });

    it("should have all NL keys present in FR", () => {
      const missing = findMissingKeys(nlKeys, frKeys);

      if (missing.length > 0) {
        throw new Error(
          `Missing ${missing.length} key(s) in FR:\n${missing.map((k) => `  → ${k}`).join("\n")}`
        );
      }

      expect(missing).toHaveLength(0);
    });

    it("should have all EN keys present in NL", () => {
      const missing = findMissingKeys(enKeys, nlKeys);

      if (missing.length > 0) {
        throw new Error(
          `Missing ${missing.length} key(s) in NL:\n${missing.map((k) => `  → ${k}`).join("\n")}`
        );
      }

      expect(missing).toHaveLength(0);
    });

    it("should have all FR keys present in NL", () => {
      const missing = findMissingKeys(frKeys, nlKeys);

      if (missing.length > 0) {
        throw new Error(
          `Missing ${missing.length} key(s) in NL:\n${missing.map((k) => `  → ${k}`).join("\n")}`
        );
      }

      expect(missing).toHaveLength(0);
    });
  });

  describe("Structure Consistency", () => {
    it("should have the same number of keys across all languages", () => {
      const counts = {
        nl: nlKeys.length,
        en: enKeys.length,
        fr: frKeys.length,
      };

      const allEqual =
        counts.nl === counts.en && counts.en === counts.fr;

      if (!allEqual) {
        throw new Error(
          `Key count mismatch:\n  NL: ${counts.nl}\n  EN: ${counts.en}\n  FR: ${counts.fr}`
        );
      }

      expect(allEqual).toBe(true);
    });

    it("should have matching top-level namespaces", () => {
      const nlNamespaces = Object.keys(nl).sort();
      const enNamespaces = Object.keys(en).sort();
      const frNamespaces = Object.keys(fr).sort();

      expect(enNamespaces).toEqual(nlNamespaces);
      expect(frNamespaces).toEqual(nlNamespaces);
    });
  });

  describe("Duplicate Detection", () => {
    const localeFiles = ["nl.json", "en.json", "fr.json"];

    localeFiles.forEach((filename) => {
      it(`should not have duplicate namespaces in ${filename}`, () => {
        const filePath = path.resolve(
          __dirname,
          `../locales/${filename}`
        );
        const content = fs.readFileSync(filePath, "utf-8");
        const duplicates = findDuplicateNamespaces(content);

        if (duplicates.length > 0) {
          throw new Error(
            `Duplicate namespace(s) found in ${filename}:\n${duplicates.map((d) => `  → ${d}`).join("\n")}`
          );
        }

        expect(duplicates).toHaveLength(0);
      });
    });
  });

  describe("Value Validation", () => {
    it("should not have empty string values in NL", () => {
      const emptyKeys = nlKeys.filter((key) => {
        const value = key.split(".").reduce((obj: unknown, k) => {
          return (obj as TranslationObject)?.[k];
        }, nl);
        return value === "";
      });

      if (emptyKeys.length > 0) {
        throw new Error(
          `Empty values found in NL:\n${emptyKeys.map((k) => `  → ${k}`).join("\n")}`
        );
      }

      expect(emptyKeys).toHaveLength(0);
    });

    it("should not have empty string values in EN", () => {
      const emptyKeys = enKeys.filter((key) => {
        const value = key.split(".").reduce((obj: unknown, k) => {
          return (obj as TranslationObject)?.[k];
        }, en);
        return value === "";
      });

      if (emptyKeys.length > 0) {
        throw new Error(
          `Empty values found in EN:\n${emptyKeys.map((k) => `  → ${k}`).join("\n")}`
        );
      }

      expect(emptyKeys).toHaveLength(0);
    });

    it("should not have empty string values in FR", () => {
      const emptyKeys = frKeys.filter((key) => {
        const value = key.split(".").reduce((obj: unknown, k) => {
          return (obj as TranslationObject)?.[k];
        }, fr);
        return value === "";
      });

      if (emptyKeys.length > 0) {
        throw new Error(
          `Empty values found in FR:\n${emptyKeys.map((k) => `  → ${k}`).join("\n")}`
        );
      }

      expect(emptyKeys).toHaveLength(0);
    });
  });
});
