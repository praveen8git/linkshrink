import { ext } from '../lib/config.js';
import { shortenUrl } from './apiClient.js';
import { copyToClipboard } from './clipboard.js';
import { showNotification } from './notification.js';

const MENU_ID = 'shorten-link-copy';

// Request debouncing to prevent rapid-fire API calls
let lastRequestTime = 0;
const DEBOUNCE_DELAY_MS = 500;
let isRequestInFlight = false;

/**
 * Creates the context menu item.
 * Should be called on installation.
 */
export function createContextMenu() {
    ext.contextMenus.create({
        id: MENU_ID,
        title: "Shorten link and copy",
        contexts: ["link"]
    }, () => {
        if (ext.runtime.lastError) {
            // Ignore duplicate item error, log others
            if (!ext.runtime.lastError.message.includes("duplicate")) {
                console.error("Context menu creation error:", ext.runtime.lastError);
            }
        }
    });
}

/**
 * Sets up the context menu event listener.
 * Should be called on startup/load.
 */
export function setupContextMenuListener() {
    ext.contextMenus.onClicked.addListener(handleContextMenuClick);
}

/**
 * Handles context menu clicks.
 * @param {object} info - Information about the item clicked and the context.
 * @param {object} tab - The details of the tab where the click took place.
 */
async function handleContextMenuClick(info, tab) {
    if (info.menuItemId === MENU_ID && info.linkUrl) {
        // Rate limiting: Check if request is already in flight
        if (isRequestInFlight) {
            showNotification("Request in progress, please wait...", "Info");
            return;
        }
        
        // Debouncing: Check if too soon after last request
        const now = Date.now();
        const timeSinceLastRequest = now - lastRequestTime;
        if (timeSinceLastRequest < DEBOUNCE_DELAY_MS) {
            showNotification("Please wait before trying again...", "Info");
            return;
        }
        
        // Mark request as in-flight
        isRequestInFlight = true;
        lastRequestTime = now;
        
        try {
            showNotification("Shortening URL...", "Processing");

            const shortUrl = await shortenUrl(info.linkUrl);

            // We no longer need the tab ID for copying, but we check if we have a valid result
            if (shortUrl) {
                await copyToClipboard(shortUrl);
                showNotification(`Copied to clipboard: ${shortUrl}`, "Success");
            } else {
                showNotification("Failed to shorten URL.", "Error");
            }
        } catch (error) {
            console.error('Error in handleContextMenuClick:', error);
            
            // Handle specific error types
            let errorMessage = "Failed to shorten URL. Please try again.";
            
            if (error.name === 'ApiError') {
                switch (error.type) {
                    case 'RATE_LIMIT':
                        errorMessage = error.message;
                        break;
                    case 'INVALID_URL':
                        errorMessage = "Invalid URL format. Please check the link.";
                        break;
                    case 'MISSING_FIELD':
                        errorMessage = "URL is required. Please try again.";
                        break;
                    case 'TIMEOUT_ERROR':
                        errorMessage = "Request timed out. Please check your connection.";
                        break;
                    case 'NETWORK_ERROR':
                        errorMessage = "Network error. Please check your connection.";
                        break;
                    default:
                        errorMessage = error.message || errorMessage;
                }
            }
            
            showNotification(errorMessage, "Error");
        } finally {
            // Always clear the in-flight flag
            isRequestInFlight = false;
        }
    }
}
