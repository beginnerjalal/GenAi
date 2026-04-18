const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
app.use(cors());
app.use(express.json());

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

app.get('/health', (req, res) => {
    res.json({ status: 'Server is running!' });
});

app.post('/api/chat', async (req, res) => {
    const { message, history } = req.body;
    if (!message) return res.status(400).json({ error: 'Message is required' });

    try {
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

        const chat = model.startChat({
            history: history || [],
        });

        const result = await chat.sendMessage(message);
        const aiResponse = result.response.text();

        res.json({ reply: aiResponse });

    } catch (error) {
        console.error('FULL ERROR:', error);
        res.status(500).json({ error: error.message });
    }
});

app.listen(5000, () => console.log('Server on http://localhost:5000'));