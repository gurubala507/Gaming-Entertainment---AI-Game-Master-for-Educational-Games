// backend/server.js
const express = require('express');
const http = require('http');
const socketio = require('socket.io');
const { MongoClient } = require('mongodb');
const { Pool } = require('pg');

// --- Configuration ---
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/aigame';
const POSTGRES_CONFIG = { /* ... your PG config ... */ };
const AI_SERVICE_URL = 'http://localhost:5000/generate_scenario'; // URL for the Python service

const app = express();
const server = http.createServer(app);
const io = socketio(server, { cors: { origin: "*" } });

// --- Database Connections ---
let mongoClient;
const pgPool = new Pool(POSTGRES_CONFIG);

async function connectDatabases() {
    // 1. MongoDB (Game State)
    mongoClient = new MongoClient(MONGODB_URI);
    await mongoClient.connect();
    console.log("MongoDB Connected");

    // 2. PostgreSQL (User Progress/Analytics)
    await pgPool.query('SELECT NOW()');
    console.log("PostgreSQL Connected");
}

// --- Real-time Game State (In-Memory for speed) ---
const activeGames = {}; // { gameId: { players: [...], currentScenario: {...}, startTime: Date } }


// --- Core Logic: Adaptive Difficulty Scaling ---
async function determineDifficultyAndFetchScenario(gameId, playerIds) {
    const db = mongoClient.db();
    const studentProfiles = [];
    
    // 1. Fetch Student Progress (from PostgreSQL)
    for (const playerId of playerIds) {
        // SQL query to get recent scores/gaps from the 'user_progress' table
        const res = await pgPool.query('SELECT recent_score, learning_gaps, grade FROM user_progress WHERE user_id = $1', [playerId]);
        studentProfiles.push(res.rows[0]);
    }
    
    // Simple Adaptive Logic: Set difficulty based on the average/lowest performer
    const avgScore = studentProfiles.reduce((sum, p) => sum + p.recent_score, 0) / studentProfiles.length;
    let difficultyContext = "Medium - Requires concept application.";

    if (avgScore < 60) {
        difficultyContext = "Easy - Reinforce basic concepts.";
    } else if (avgScore > 85) {
        difficultyContext = "Hard - Multi-step problem-solving and critical thinking.";
    }

    // 2. Request new scenario from the Python AI Game Master Service
    const aiPayload = {
        subject: "Science", 
        topic: "Photosynthesis", 
        grade_level: studentProfiles[0].grade,
        difficulty_context: difficultyContext,
        student_profiles: studentProfiles // Can pass all profiles for deeper AI personalization
    };

    // Use a library like 'axios' or 'fetch' to call the Python service
    const aiResponse = await fetch(AI_SERVICE_URL, { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(aiPayload)
    }).then(res => res.json());

    // 3. Save new scenario to MongoDB (Active Game State)
    const scenarioData = { 
        gameId, 
        scenario: aiResponse, 
        state: 'active' 
    };
    await db.collection('game_states').insertOne(scenarioData);
    
    return aiResponse;
}

// --- Real-time Multiplayer (Socket.io) ---
io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    socket.on('joinGame', async ({ gameId, playerId }) => {
        socket.join(gameId);
        
        // Simplified player tracking
        if (!activeGames[gameId]) {
            activeGames[gameId] = { players: new Set(), currentScenario: null };
        }
        activeGames[gameId].players.add(playerId);
        
        // When enough players join (e.g., 2 for a multiplayer game), generate scenario
        if (activeGames[gameId].players.size >= 2 && !activeGames[gameId].currentScenario) {
            const playerArray = Array.from(activeGames[gameId].players);
            const scenario = await determineDifficultyAndFetchScenario(gameId, playerArray);
            activeGames[gameId].currentScenario = scenario;
            
            // Send the new, dynamic scenario to all players
            io.to(gameId).emit('newScenario', scenario);
        }
    });
    
    // Handles player submission for the puzzle answer
    socket.on('submitAnswer', async ({ gameId, playerId, answer }) => {
        const game = activeGames[gameId];
        if (!game || !game.currentScenario) return;

        const isCorrect = (answer.toLowerCase() === game.currentScenario.correct_answer.toLowerCase());
        
        // 1. Send immediate feedback
        socket.emit('answerResult', { isCorrect, message: isCorrect ? "Correct!" : "Try again." });

        if (isCorrect) {
            // 2. Store learning outcome in PostgreSQL (Analytics/Assessment)
            const query = `
                INSERT INTO learning_analytics (user_id, scenario_id, is_correct, time_taken, subject)
                VALUES ($1, $2, $3, $4, $5);
            `;
            const values = [
                playerId, 
                game.currentScenario.scenario_id, 
                true, 
                Date.now() - game.startTime, // Simplified time tracking
                game.currentScenario.subject
            ];
            await pgPool.query(query, values);

            // 3. Trigger next phase for all players
            io.to(gameId).emit('scenarioComplete', { winner: playerId });
            
            // Cleanup and prepare for the next dynamic scenario
            delete activeGames[gameId].currentScenario; 
        }
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        // ... Logic to handle player leaving a game ...
    });
});

// --- Server Startup ---
async function startServer() {
    try {
        await connectDatabases();
        server.listen(3000, () => {
            console.log('Game Backend listening on *:3000');
        });
    } catch (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
    }
}

startServer();