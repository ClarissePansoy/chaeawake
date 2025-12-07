// Live Transcription Module
// Handles Web Speech API for live speech-to-text with pre-warming and retry logic

let recognition = null;
let isPreWarmed = false;
let retryCount = 0;
const MAX_RETRIES = 3;

// Pre-warm the Speech API (call this in lobby before joining room)
export function preWarmSpeechAPI() {
    if (!('webkitSpeechRecognition' in window)) {
        console.warn('Web Speech API not supported in this browser.');
        return Promise.resolve(false);
    }

    return new Promise((resolve) => {
        console.log('Pre-warming Speech API...');

        const warmupRecognition = new webkitSpeechRecognition();
        warmupRecognition.continuous = false;
        warmupRecognition.interimResults = false;
        warmupRecognition.lang = 'fil-PH';

        // Quick warmup - just initialize connection to Google servers
        warmupRecognition.onstart = () => {
            console.log('Speech API pre-warmed successfully');
            isPreWarmed = true;
            // Stop immediately after warming up
            setTimeout(() => {
                try { warmupRecognition.stop(); } catch (e) { }
            }, 500);
            resolve(true);
        };

        warmupRecognition.onerror = (event) => {
            if (event.error === 'not-allowed') {
                console.warn('Microphone permission needed for Speech API');
            } else if (event.error !== 'aborted') {
                console.warn('Speech API warmup error:', event.error);
            }
            resolve(false);
        };

        warmupRecognition.onend = () => {
            resolve(isPreWarmed);
        };

        try {
            warmupRecognition.start();
        } catch (e) {
            console.warn('Could not pre-warm Speech API:', e);
            resolve(false);
        }
    });
}

// Check if Speech API is supported
export function isSpeechAPISupported() {
    return 'webkitSpeechRecognition' in window;
}

// Get current status
export function getTranscriptionStatus() {
    return {
        supported: isSpeechAPISupported(),
        preWarmed: isPreWarmed,
        running: window.recognitionRunning || false,
        retryCount: retryCount
    };
}

// Main function to start live transcription with retry logic
export function startLiveTranscription(roomId, userRole, appendTranscriptCallback, socket, onStatusChange) {
    if (!('webkitSpeechRecognition' in window)) {
        console.warn('Web Speech API not supported in this browser.');
        if (onStatusChange) onStatusChange('unsupported');
        return;
    }

    // Prevent multiple instances
    if (window.recognitionRunning) {
        return;
    }

    // Notify loading state
    if (onStatusChange) onStatusChange('loading');
    retryCount = 0;

    function initRecognition() {
        recognition = new webkitSpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        // Filipino (Taglish - handles mixed Tagalog/English)
        recognition.lang = 'fil-PH';

        recognition.onstart = () => {
            window.recognitionRunning = true;
            retryCount = 0;
            console.log('Live transcription started');
            if (onStatusChange) onStatusChange('active');
        };

        recognition.onresult = (event) => {
            let finalTranscript = '';
            let interimTranscript = '';

            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                } else {
                    interimTranscript += event.results[i][0].transcript;
                }
            }

            if (finalTranscript) {
                console.log('Transcript:', finalTranscript);
                socket.emit('subtitle', finalTranscript);
                appendTranscriptCallback(userRole, finalTranscript);
            }
        };

        recognition.onerror = (event) => {
            // Suppress 'aborted' error spam - it's normal during WebRTC calls
            if (event.error === 'aborted') {
                return;
            }
            if (event.error === 'not-allowed') {
                console.error('Microphone permission denied for Speech API');
                window.recognitionRunning = false;
                if (onStatusChange) onStatusChange('permission-denied');
                return;
            }
            if (event.error === 'no-speech') {
                // No speech detected, this is normal
                return;
            }
            console.error('Speech recognition error:', event.error);
            if (onStatusChange) onStatusChange('error');
        };

        recognition.onend = () => {
            window.recognitionRunning = false;

            // Only restart if still in a room
            if (roomId) {
                retryCount++;

                if (retryCount <= MAX_RETRIES) {
                    console.log(`Transcription ended, retrying (${retryCount}/${MAX_RETRIES})...`);
                    if (onStatusChange) onStatusChange('retrying');

                    setTimeout(() => {
                        if (roomId && !window.recognitionRunning) {
                            try {
                                recognition.start();
                            } catch (e) {
                                console.error('Retry failed:', e);
                                if (onStatusChange) onStatusChange('error');
                            }
                        }
                    }, 500); // Faster retry
                } else {
                    // Reset retry count and try again after longer delay
                    retryCount = 0;
                    setTimeout(() => {
                        if (roomId && !window.recognitionRunning) {
                            try {
                                recognition.start();
                            } catch (e) {
                                // Silently handle
                            }
                        }
                    }, 2000);
                }
            }
        };

        return recognition;
    }

    recognition = initRecognition();

    try {
        recognition.start();
        console.log('Starting transcription...');
    } catch (e) {
        console.error('Failed to start speech recognition:', e);
        window.recognitionRunning = false;

        // Retry after delay
        if (retryCount < MAX_RETRIES) {
            retryCount++;
            if (onStatusChange) onStatusChange('retrying');
            setTimeout(() => {
                initRecognition();
                try { recognition.start(); } catch (e) { }
            }, 1000);
        } else {
            if (onStatusChange) onStatusChange('error');
        }
    }
}

export function stopLiveTranscription() {
    if (recognition) {
        window.recognitionRunning = false;
        try {
            recognition.stop();
        } catch (e) { }
    }
}
