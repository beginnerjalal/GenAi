const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

let pdfjsLib;

(async () => {
    pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
})();

const app = express();
app.use(cors());
app.use(express.json());

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

let businessKnowledge = '';

// ✅ Load PDF from Google Drive
async function loadKnowledgeFromDrive() {
    try {
        if (!pdfjsLib) {
            pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
        }

        const url = process.env.BUSINESS_PDF_URL;

        const res = await fetch(url);
        const buffer = await res.arrayBuffer();

        const loadingTask = pdfjsLib.getDocument({ data: buffer });
        const pdf = await loadingTask.promise;

        let textContent = '';

        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();

            const pageText = content.items.map(item => item.str).join(' ');
            textContent += pageText + '\n';
        }

        businessKnowledge = textContent;

        console.log('✅ Knowledge loaded:', businessKnowledge.length, 'chars');

    } catch (err) {
        console.error('❌ Error loading PDF:', err.message);
    }
}

// load once on start
loadKnowledgeFromDrive();

app.get('/health', (req, res) => {
    res.json({
        status: 'Server running',
        knowledgeLoaded: businessKnowledge.length > 0
    });
});

// 🔥 MAIN CHAT ROUTE
app.post('/api/chat', async (req, res) => {
    const { message, history, systemPrompt } = req.body;

    if (!message) {
        return res.status(400).json({ error: 'Message is required' });
    }

    try {
        const model = genAI.getGenerativeModel({
            model: 'gemini-2.5-flash',
            systemInstruction: `
${systemPrompt || ''}

You are an AI assistant for a car garage.

You MUST prioritize the business information below.

--- STRICT RULES ---

1. ALWAYS search the business information before answering
2. If answer exists → return it completely (do not skip details)
3. NEVER give partial answers when multiple related details exist

--- LOCATION RULE ---
If user asks about location, address, or directions:
→ ALWAYS include BOTH:
   • Full address
   • Google Maps link
→ Format clearly like:

📍 Address:
<address>

🗺️ Google Maps:
<link>

--- CONTACT RULE ---
If user asks for contact:
→ Return ALL available numbers with names

--- FALLBACK RULE ---
If business-related info is missing:
→ respond with:
"For exact details, please contact us at:
Shani: +91 9616059630
Sandeep: +91 9005727800"

--- GENERAL QUESTIONS ---
If unrelated (e.g., Elon Musk):
→ answer normally

--- FORMATTING RULES ---
• Always format links as clickable URLs (starting with https://)
• Use clean structured format (bullets / sections)
• Keep response short but complete

--- BUSINESS INFORMATION ---
${businessKnowledge}
`
        });

        const chat = model.startChat({
            history: history || []
        });

        // ✅ Streaming headers
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        const result = await chat.sendMessageStream(message);

        for await (const chunk of result.stream) {
            const text = chunk.text();
            if (text) {
                res.write(`data: ${JSON.stringify({ text })}\n\n`);
            }
        }

        res.write('data: [DONE]\n\n');
        res.end();

    } catch (error) {
        console.error('Streaming error:', error.message);

        const isQuota = error.message.includes('quota');

        res.write(`data: ${JSON.stringify({
            error: isQuota
                ? '⚠️ Daily limit reached. Try again later.'
                : error.message
        })}\n\n`);

        res.end();
    }
});

app.listen(5000, () => {
    console.log('🚀 Server running on http://localhost:5000');
});