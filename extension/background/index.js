import { ext } from '../lib/config.js';
import { createContextMenu, setupContextMenuListener } from './contextMenu.js';

// Initialize the extension
ext.runtime.onInstalled.addListener(() => {
    // Create context menu
    createContextMenu();
});

// Ensure the listener is registered immediately when the script loads
setupContextMenuListener();
