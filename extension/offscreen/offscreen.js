import { ext } from '../lib/config.js';

ext.runtime.onMessage.addListener(handleMessages);

async function handleMessages(message, sender, sendResponse) {
    // Strict message validation to prevent injection attacks
    
    // 1. Validate message is an object
    if (!message || typeof message !== 'object') {
        console.warn('[Security] Invalid message format - not an object');
        return;
    }
    
    // 2. Validate target
    if (message.target !== 'offscreen-doc') {
        return; // Not for us, ignore
    }
    
    // 3. Validate message type
    if (message.type !== 'copy-data') {
        console.warn('[Security] Unknown message type:', message.type);
        return;
    }
    
    // 4. Validate payload exists and is correct type
    if (!message.data || typeof message.data !== 'string') {
        console.error('[Security] Invalid clipboard data type:', typeof message.data);
        return;
    }
    
    // 5. Validate sender is from same extension
    if (!sender.id || sender.id !== ext.runtime.id) {
        console.error('[Security] Untrusted sender:', sender.id);
        return;
    }
    
    // All validations passed, process the message
    handleClipboardWrite(message.data);
}

async function handleClipboardWrite(data) {
    try {
        if (typeof data !== 'string') {
            throw new TypeError(`Value provided must be a 'string', got '${typeof data}'.`);
        }

        const textCopyTarget = document.querySelector('#text-copy-target');
        textCopyTarget.value = data;
        textCopyTarget.select();
        document.execCommand('copy');
    } catch (error) {
        console.error('Failed to copy text:', error);
    }
}
