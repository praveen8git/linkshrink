/**
 * Security utilities for browser extension
 * 
 * Provides:
 * - Safe fetch wrapper with timeout
 * - Message validation utilities
 * - URL validation for storage
 * - Request debouncing for rate limiting
 */

/**
 * Safe fetch wrapper with timeout and error normalization
 * 
 * @param {string} url - URL to fetch
 * @param {object} options - Fetch options
 * @param {number} timeoutMs - Timeout in milliseconds (default: 8000)
 * @returns {Promise<Response>} - Fetch response
 * @throws {Error} - On timeout or network error
 */
export async function safeFetch(url, options = {}, timeoutMs = 8000) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    
    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal,
            headers: {
                'Content-Type': 'application/json',
                ...(options.headers || {})
            }
        });
        
        clearTimeout(timeoutId);
        return response;
        
    } catch (error) {
        clearTimeout(timeoutId);
        
        // Normalize timeout errors
        if (error.name === 'AbortError') {
            const timeoutError = new Error(`Request timeout after ${timeoutMs}ms`);
            timeoutError.name = 'TimeoutError';
            throw timeoutError;
        }
        
        // Re-throw other errors as-is
        throw error;
    }
}

/**
 * Validate URL format and protocol
 * 
 * @param {string} url - URL to validate
 * @param {string[]} allowedProtocols - Allowed protocols (default: ['http', 'https'])
 * @returns {boolean} - True if valid
 */
export function validateUrl(url, allowedProtocols = ['http', 'https']) {
    if (!url || typeof url !== 'string') {
        return false;
    }
    
    try {
        const parsed = new URL(url);
        const protocol = parsed.protocol.replace(':', '');
        return allowedProtocols.includes(protocol);
    } catch {
        return false;
    }
}

/**
 * Validate message structure and type
 * 
 * @param {any} message - Message to validate
 * @param {string} expectedType - Expected message type
 * @param {object} schema - Schema for validation (optional)
 * @returns {boolean} - True if valid
 */
export function validateMessage(message, expectedType, schema = {}) {
    // Check message is an object
    if (!message || typeof message !== 'object') {
        return false;
    }
    
    // Check message type
    if (message.type !== expectedType) {
        return false;
    }
    
    // Validate schema if provided
    for (const [key, expectedTypeStr] of Object.entries(schema)) {
        if (!(key in message)) {
            return false;
        }
        
        const actualType = typeof message[key];
        if (actualType !== expectedTypeStr) {
            return false;
        }
    }
    
    return true;
}

/**
 * Create a debouncer for rate limiting
 * 
 * @param {number} delayMs - Delay in milliseconds (default: 500)
 * @returns {Function} - Debounced function wrapper
 */
export function createDebouncer(delayMs = 500) {
    let timeoutId = null;
    let isWaiting = false;
    
    return async function debounce(fn) {
        // If already waiting, reject
        if (isWaiting) {
            throw new Error('Request already in progress');
        }
        
        // Clear any pending timeout
        if (timeoutId) {
            clearTimeout(timeoutId);
        }
        
        // Mark as waiting
        isWaiting = true;
        
        return new Promise((resolve, reject) => {
            timeoutId = setTimeout(async () => {
                try {
                    const result = await fn();
                    resolve(result);
                } catch (error) {
                    reject(error);
                } finally {
                    isWaiting = false;
                    timeoutId = null;
                }
            }, delayMs);
        });
    };
}

/**
 * Sanitize log output for production
 * Removes sensitive information from log messages
 * 
 * @param {string} message - Log message
 * @param {any} data - Data to log (optional)
 * @returns {object} - Sanitized log object
 */
export function sanitizeLog(message, data = null) {
    const isDev = typeof location !== 'undefined' && 
                  (location.hostname === 'localhost' || location.hostname === '127.0.0.1');
    
    if (isDev) {
        // In development, log everything
        return { message, data };
    }
    
    // In production, sanitize URLs and sensitive data
    const sanitizedData = data ? 
        JSON.parse(JSON.stringify(data).replace(/https?:\/\/[^\s"]+/g, '[URL_REDACTED]')) : 
        null;
    
    return { message, data: sanitizedData };
}
