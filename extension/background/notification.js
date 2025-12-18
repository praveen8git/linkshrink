import { ext } from '../lib/config.js';

/**
 * Shows a notification to the user.
 * @param {string} message - The message to display.
 * @param {string} [title='Link Shortener'] - The title of the notification.
 */
export function showNotification(message, title = 'Link Shortener') {
    ext.notifications.create({
        type: 'basic',
        iconUrl: '../icons/icon128.png', // Ensure this path is correct relative to background script location or use absolute path from root
        title: title,
        message: message,
        priority: 1
    });
}
