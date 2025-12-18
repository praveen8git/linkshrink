import { ext } from '../lib/config.js';

/**
 * Copies text to the clipboard.
 * Uses browser-specific strategy:
 * - Chrome: Offscreen API (required in MV3 service workers)
 * - Firefox: navigator.clipboard API (available in background scripts)
 * 
 * @param {string} text - The text to copy.
 */
export async function copyToClipboard(text) {
    try {
        // Detect browser: Firefox uses 'browser' global, Chrome uses 'chrome' global
        const isFirefox = typeof browser !== "undefined";
        
        if (isFirefox) {
            // Firefox: Use navigator.clipboard (available in background scripts)
            await navigator.clipboard.writeText(text);
            console.log('Copied to clipboard using navigator.clipboard (Firefox)');
        } else {
            // Chrome: Use Offscreen API
            await setupOffscreenDocument('offscreen/offscreen.html');
            await ext.runtime.sendMessage({
                type: 'copy-data',
                target: 'offscreen-doc',
                data: text
            });
            console.log('Copied to clipboard using Offscreen API (Chrome)');
        }
    } catch (error) {
        console.error('Error copying to clipboard:', error);
        throw error;
    }
}

let creating; // A global promise to avoid concurrency issues
async function setupOffscreenDocument(path) {
    // Check all windows controlled by the service worker to see if one
    // of them is the offscreen document with the given path
    const offscreenUrl = ext.runtime.getURL(path);
    const existingContexts = await ext.runtime.getContexts({
        contextTypes: ['OFFSCREEN_DOCUMENT'],
        documentUrls: [offscreenUrl]
    });

    if (existingContexts.length > 0) {
        return;
    }

    // create offscreen document
    if (creating) {
        await creating;
    } else {
        creating = ext.offscreen.createDocument({
            url: path,
            reasons: ['CLIPBOARD'],
            justification: 'To copy the shortened URL to the clipboard',
        });
        await creating;
        creating = null;
    }
}
