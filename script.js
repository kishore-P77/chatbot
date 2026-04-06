// --- Configuration ---
const systemApiKey = "AIzaSyDDhDl0fJizg_Mqb6UVmpNtg9Cyyj8KIbA";
let userApiKey = localStorage.getItem('gemini_api_key') || "";

// State
let isListening = false;
let isGenerationMode = false;
let currentImageBase64 = null;
let currentImageMimeType = null;
let recognition = null;
let synthesis = window.speechSynthesis;
let currentPlayBtn = null;

// --- DOM Elements ---
const chatContainer = document.getElementById('chat-container');
const messagesList = document.getElementById('messages-list');
const userInput = document.getElementById('user-input');
const sendBtn = document.getElementById('send-btn');
const micBtn = document.getElementById('mic-btn');
const stopAllBtn = document.getElementById('stop-all-btn');
const typingIndicator = document.getElementById('typing-indicator');
const settingsModal = document.getElementById('settings-modal');
const apiKeyInput = document.getElementById('api-key-input');
const welcomeMessage = document.getElementById('welcome-message');
const imagePreviewContainer = document.getElementById('image-preview-container');
const imagePreview = document.getElementById('image-preview');
const fileInput = document.getElementById('file-input');
const genModeBtn = document.getElementById('gen-mode-btn');
const inputContainer = document.getElementById('input-container');
const modeIndicator = document.getElementById('mode-indicator');

// --- Initialization ---
lucide.createIcons();
apiKeyInput.value = userApiKey;
userInput.focus();

// Load History on Init
try {
    loadHistory();
} catch (e) {
    console.error("Failed to load history:", e);
}

// Initialize Speech Recognition
if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.lang = 'en-US';
    recognition.onstart = () => {
        isListening = true;
        micBtn.classList.add('mic-active');
        userInput.placeholder = "Listening...";
    };
    recognition.onend = () => {
        isListening = false;
        micBtn.classList.remove('mic-active');
        updatePlaceholder();
    };
    recognition.onresult = (event) => {
        userInput.value = event.results[0][0].transcript;
        autoResize(userInput);
        setTimeout(() => sendMessage(), 500);
    };
} else {
    if (micBtn) micBtn.style.display = 'none';
}

// --- Core Functions ---

function toggleGenerationMode() {
    isGenerationMode = !isGenerationMode;

    if (isGenerationMode) {
        // Visuals for Generation Mode
        inputContainer.classList.add('ring-2', 'ring-purple-500', 'border-purple-500');
        genModeBtn.classList.add('text-purple-600', 'bg-purple-50');
        genModeBtn.classList.remove('text-zinc-400');
        sendBtn.classList.remove('bg-black', 'hover:bg-zinc-800');
        sendBtn.classList.add('bg-purple-600', 'hover:bg-purple-700');
        modeIndicator.innerText = "✨ Image Generation Mode Active";
        modeIndicator.classList.add('text-purple-600');
        updatePlaceholder();

        // Clear any attached images (Vision and Gen don't mix usually)
        clearImage();
    } else {
        // Revert to Chat Mode
        inputContainer.classList.remove('ring-2', 'ring-purple-500', 'border-purple-500');
        genModeBtn.classList.remove('text-purple-600', 'bg-purple-50');
        genModeBtn.classList.add('text-zinc-400');
        sendBtn.classList.add('bg-black', 'hover:bg-zinc-800');
        sendBtn.classList.remove('bg-purple-600', 'hover:bg-purple-700');
        modeIndicator.innerText = "AI can make mistakes. Please double-check responses.";
        modeIndicator.classList.remove('text-purple-600');
        updatePlaceholder();
    }
}

function updatePlaceholder() {
    if (isGenerationMode) userInput.placeholder = "Describe the image to generate...";
    else userInput.placeholder = "Message Gemini...";
}

function handleFileSelect(event) {
    const file = event.target.files[0];
    if (file) {
        if (isGenerationMode) toggleGenerationMode();
        const reader = new FileReader();
        reader.onload = function (e) {
            currentImageBase64 = e.target.result.split(',')[1];
            currentImageMimeType = file.type;
            imagePreview.src = e.target.result;
            imagePreviewContainer.classList.remove('hidden');
        };
        reader.readAsDataURL(file);
    }
}

function clearImage() {
    fileInput.value = '';
    currentImageBase64 = null;
    currentImageMimeType = null;
    imagePreviewContainer.classList.add('hidden');
}

function toggleListening() {
    if (!recognition) return;
    if (isListening) recognition.stop();
    else recognition.start();
}

function toggleSettings() {
    settingsModal.classList.toggle('hidden');
    if (!settingsModal.classList.contains('hidden')) apiKeyInput.focus();
}

function saveApiKey() {
    const key = apiKeyInput.value.trim();
    if (key) {
        localStorage.setItem('gemini_api_key', key);
        userApiKey = key;
        toggleSettings();
        addSystemMessage("success", "API Key connected successfully.");
    }
}

// --- History Management ---
function loadHistory() {
    try {
        const historyStr = localStorage.getItem('chat_history');
        const history = historyStr ? JSON.parse(historyStr) : [];

        if (history.length > 0 && welcomeMessage) {
            welcomeMessage.style.display = 'none';
        }

        history.forEach(msg => {
            renderMessageUI(msg.content, msg.isUser, msg.isImage);
        });
        scrollToBottom();
        console.log("Chat history loaded:", history.length, "messages.");
    } catch (err) {
        console.error("Error loading history:", err);
    }
}

function clearHistory() {
    if (confirm("Are you sure you want to clear the chat history?")) {
        localStorage.removeItem('chat_history');
        messagesList.innerHTML = '';
        welcomeMessage.style.display = 'block';
        toggleSettings();
        addSystemMessage("success", "Chat history cleared.");
    }
}

function saveMessageToHistory(content, isUser, isImage) {
    try {
        const history = JSON.parse(localStorage.getItem('chat_history')) || [];

        // Safety: If content is a huge image (base64) and > 100KB, avoid saving to localStorage 
        // to prevent "QuotaExceededError" which breaks the app.
        if (isImage && content.length > 100000) {
            history.push({ content: "https://placehold.co/600x400?text=Image+Saved+(Too+Large+for+Storage)", isUser, isImage: true });
        } else {
            history.push({ content, isUser, isImage });
        }

        localStorage.setItem('chat_history', JSON.stringify(history));
    } catch (e) {
        console.warn("Could not save to history (likely storage full):", e);
    }
}

function autoResize(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 'px';
}

function handleEnter(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
}

// --- Audio Functions ---
function toggleSpeech(btn) {
    if (currentPlayBtn === btn) { stopSpeaking(); return; }
    stopSpeaking();
    const textContainer = btn.closest('.flex-1').querySelector('.prose');
    if (!textContainer) return;

    btn.innerHTML = '<i data-lucide="square" class="w-4 h-4 fill-zinc-600"></i>';
    btn.classList.add('text-zinc-900');
    lucide.createIcons();
    currentPlayBtn = btn;
    stopAllBtn.classList.remove('hidden');

    const utterance = new SpeechSynthesisUtterance(textContainer.innerText);
    utterance.onend = () => resetPlayButton(btn);
    synthesis.speak(utterance);
}

function stopSpeaking() {
    if (synthesis.speaking) synthesis.cancel();
    if (currentPlayBtn) resetPlayButton(currentPlayBtn);
    stopAllBtn.classList.add('hidden');
}

function resetPlayButton(btn) {
    if (!btn) return;
    btn.innerHTML = '<i data-lucide="volume-2" class="w-4 h-4"></i>';
    btn.classList.remove('text-zinc-900');
    lucide.createIcons();
    if (btn === currentPlayBtn) currentPlayBtn = null;
}

// --- Chat Functions ---

function renderMessageUI(content, isUser, isImage = false) {
    if (welcomeMessage) welcomeMessage.style.display = 'none';

    const div = document.createElement('div');
    div.className = "flex gap-4 w-full animate-in fade-in slide-in-from-bottom-2 duration-300";

    let innerHTMLContent = '';
    if (isImage) {
        innerHTMLContent = `<img src="${content}" class="rounded-lg max-w-full h-auto shadow-sm border border-zinc-200">`;
    } else {
        innerHTMLContent = isUser ? `<div class="whitespace-pre-wrap text-sm leading-relaxed">${content}</div>`
            : DOMPurify.sanitize(marked.parse(content));
    }

    if (isUser) {
        div.className += " flex-row-reverse";
        div.innerHTML = `
            <div class="w-8 h-8 rounded-full bg-zinc-200 flex-shrink-0 flex items-center justify-center text-zinc-500 overflow-hidden">
                <i data-lucide="user" class="w-4 h-4"></i>
            </div>
            <div class="bg-zinc-100 text-zinc-800 px-5 py-3 rounded-2xl rounded-tr-sm max-w-[85%] shadow-sm flex flex-col gap-2">
                ${isImage ? '' : ''}
                ${innerHTMLContent}
            </div>
        `;
    } else {
        div.innerHTML = `
            <div class="w-8 h-8 rounded-full bg-zinc-900 flex-shrink-0 flex items-center justify-center text-white shadow-sm">
                <i data-lucide="sparkles" class="w-4 h-4 fill-white/20"></i>
            </div>
            <div class="flex-1 min-w-0 py-1">
                <div class="flex items-center justify-between mb-1">
                    <div class="font-semibold text-xs text-zinc-900">Gemini</div>
                    ${!isImage ? `<button onclick="toggleSpeech(this)" class="p-1 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-md transition-colors"><i data-lucide="volume-2" class="w-4 h-4"></i></button>` : ''}
                </div>
                <div class="prose prose-sm max-w-none text-zinc-700">
                    ${innerHTMLContent}
                </div>
            </div>
        `;
    }

    messagesList.appendChild(div);
    lucide.createIcons();

    // Syntax Highlighting
    if (window.hljs) {
        div.querySelectorAll('pre code').forEach((block) => hljs.highlightElement(block));
    }

    scrollToBottom();
}

function addMessage(content, isUser, isImage = false) {
    renderMessageUI(content, isUser, isImage);
    saveMessageToHistory(content, isUser, isImage);
}

function addSystemMessage(type, text) {
    const div = document.createElement('div');
    const colorClass = type === 'error' ? 'text-red-500 bg-red-50' : type === 'info' ? 'text-blue-500 bg-blue-50' : 'text-emerald-600 bg-emerald-50';
    div.className = `text-center text-xs py-2 px-4 rounded-full mx-auto my-4 w-fit ${colorClass}`;
    div.innerHTML = `<span class="font-medium">${text}</span>`;
    messagesList.appendChild(div);
    scrollToBottom();
}

function scrollToBottom() {
    if (chatContainer) {
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }
}

async function sendMessage() {
    const text = userInput.value.trim();
    const activeKey = userApiKey || systemApiKey;

    if (!text && !currentImageBase64) return;

    stopSpeaking();

    const tempImage = currentImageBase64;

    if (tempImage && !isGenerationMode) {
        renderMessageUI(text, true, false);
        saveMessageToHistory(text, true, false);
    } else {
        addMessage(text, true, false);
    }

    userInput.value = '';
    userInput.style.height = 'auto';
    clearImage();

    if (!activeKey) {
        setTimeout(() => { addSystemMessage("error", "API Key Missing."); toggleSettings(); }, 500);
        return;
    }

    typingIndicator.classList.remove('hidden');
    sendBtn.disabled = true;

    try {
        let url, payload;
        let isFallback = false;

        if (isGenerationMode) {
            // --- ATTEMPT 1: IMAGEN MODEL ---
            url = `https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${activeKey}`;
            payload = {
                instances: [{ prompt: text }],
                parameters: { sampleCount: 1 }
            };

            try {
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error?.message || "Imagen Error");
                }

                if (data.predictions && data.predictions[0] && data.predictions[0].bytesBase64Encoded) {
                    const imgData = `data:image/png;base64,${data.predictions[0].bytesBase64Encoded}`;
                    addMessage(imgData, false, true);
                    toggleGenerationMode();
                    return; // Success! Exit function.
                } else {
                    throw new Error("No image data returned.");
                }

            } catch (imagenError) {
                console.warn("Imagen 4.0 failed, attempting SVG fallback...", imagenError);
                // If Imagen fails, we fall through to the logic below to try SVG generation
                isFallback = true;
            }
        }

        // --- ATTEMPT 2: STANDARD GEMINI (Chat, Vision, or SVG Fallback) ---

        url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${activeKey}`;

        let geminiPayload;

        if (isFallback) {
            // SVG Generation Prompt
            addSystemMessage("info", "Imagen model unavailable. Generating vector illustration instead...");
            geminiPayload = {
                contents: [{
                    parts: [{
                        text: `You are an SVG artist. Generate a colorful, simple, modern SVG code for an image of: "${text}". 
                        Return ONLY the raw <svg>...</svg> code. Do not wrap it in markdown backticks. Do not include XML declarations.`
                    }]
                }]
            };
        } else {
            // Normal Chat/Vision
            const parts = [{ text: text }];
            if (tempImage) {
                parts.push({
                    inline_data: {
                        mime_type: currentImageMimeType || "image/jpeg",
                        data: tempImage
                    }
                });
            }
            geminiPayload = {
                system_instruction: {
                    parts: [{ text: `You are a helpful assistant. The current date is ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}.` }]
                },
                contents: [{ parts: parts }]
            };
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(geminiPayload)
        });

        const data = await response.json();

        if (!response.ok) {
            if (data.error?.message?.includes('API key') || data.error?.status === 'INVALID_ARGUMENT') {
                throw new Error("INVALID_KEY");
            }
            throw new Error(data.error?.message || "API Error");
        }

        let botResponse = data.candidates[0].content.parts[0].text;

        if (isFallback) {
            // Clean up SVG response
            botResponse = botResponse.replace(/```svg/g, '').replace(/```/g, '').trim();
            if (botResponse.startsWith('<svg')) {
                const base64SVG = btoa(unescape(encodeURIComponent(botResponse)));
                const imgData = `data:image/svg+xml;base64,${base64SVG}`;
                addMessage(imgData, false, true);
                toggleGenerationMode();
            } else {
                addMessage("Sorry, I couldn't generate an image illustration either.", false);
                toggleGenerationMode();
            }
        } else {
            addMessage(botResponse, false);
        }

    } catch (error) {
        console.error(error);
        if (error.message === "INVALID_KEY") {
            addSystemMessage("error", "Invalid API Key. Please check Settings.");
            setTimeout(() => toggleSettings(), 1500);
        } else {
            addSystemMessage("error", `Error: ${error.message}`);
        }
    } finally {
        typingIndicator.classList.add('hidden');
        sendBtn.disabled = false;
        userInput.focus();
    }
}