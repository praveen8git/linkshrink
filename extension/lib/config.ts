/**
 * Cross-browser compatibility layer and configuration management
 * 
 * This module provides:
 * 1. A single `ext` object that works across Chrome and Firefox
 * 2. Centralized API endpoint constant
 */

// @ts-ignore: Globals provided by browser environment
export const ext = parseBrowser();

function parseBrowser() {
    const g = globalThis;
    // @ts-ignore: globalThis.browser
    if (typeof g.browser !== "undefined") return g.browser;
    // @ts-ignore: globalThis.chrome
    if (typeof g.chrome !== "undefined") return g.chrome;
    return null;
}

/**
 * Default API base URL
 * This is replaced at build time
 */
export const API_BASE_URL = "__API_BASE_URL__";
