import { API_BASE_URL } from '../lib/config.js';
import { safeFetch } from '../lib/security.js';

/**
 * Custom error class for API errors
 */
class ApiError extends Error {
    constructor(message, type, retryAfter = null) {
        super(message);
        this.name = 'ApiError';
        this.type = type;
        this.retryAfter = retryAfter;
    }
}

/**
 * Sends the long URL to the backend API to get a shortened version.
 * @param {string} longUrl - The URL to shorten.
 * @returns {Promise<string>} - The shortened URL.
 * @throws {ApiError} - Custom error with type and retry information
 */
export async function shortenUrl(longUrl) {
    // Get API endpoint from constant
    const API_ENDPOINT = `${API_BASE_URL}/api/shorten`;

    try {
        // Use safeFetch with 8-second timeout
        const response = await safeFetch(API_ENDPOINT, {
            method: 'POST',
            body: JSON.stringify({ longUrl }),
        }, 8000);

        const data = await response.json();

        // Handle successful response
        if (data.success === true && data.data) {
            return data.data;
        }

        // Handle error responses
        if (data.success === false) {
            // Rate limit error
            if (data.error === 'Rate limit exceeded') {
                const retryAfter = data.retryAfter || parseInt(response.headers.get('Retry-After')) || 60;
                const minutes = Math.ceil(retryAfter / 60);
                const timeUnit = minutes > 1 ? `${minutes} minutes` : `${retryAfter} seconds`;
                throw new ApiError(
                    data.message || `Too many requests. Please try again in ${timeUnit}.`,
                    'RATE_LIMIT',
                    retryAfter
                );
            }

            // Invalid URL format
            if (data.error === 'Invalid URL format') {
                throw new ApiError(
                    'The URL format is invalid. Please check the URL and try again.',
                    'INVALID_URL'
                );
            }

            // Missing field error
            if (data.error === "Missing 'longUrl' field") {
                throw new ApiError(
                    'URL is required. Please try again.',
                    'MISSING_FIELD'
                );
            }

            // Generic error fallback
            throw new ApiError(
                data.error || 'An error occurred while shortening the URL.',
                'UNKNOWN'
            );
        }

        // Unexpected response format
        throw new ApiError(
            'Unexpected response from server.',
            'INVALID_RESPONSE'
        );

    } catch (error) {
        console.error('Error shortening URL:', error);
        
        // Re-throw ApiError as-is
        if (error instanceof ApiError) {
            throw error;
        }

        // Handle timeout errors specifically
        if (error.name === 'TimeoutError') {
            throw new ApiError(
                'Request timed out. Please check your connection and try again.',
                'TIMEOUT_ERROR'
            );
        }

        // Network or other errors
        throw new ApiError(
            'Network error. Please check your connection and try again.',
            'NETWORK_ERROR'
        );
    }
}
