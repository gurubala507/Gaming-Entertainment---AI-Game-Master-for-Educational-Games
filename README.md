AI Game Master for Educational Games 

Project Overview

This project outlines the development of a comprehensive, full-stack, AI-powered educational gaming platform. The goal is to create dynamic, curriculum-aligned, and personalized learning experiences tailored for Indian students, strictly adhering to national educational standards.

The system's core is the AI Game Master, which uses Google Gemini to dynamically generate educational game scenarios, including storylines and complex puzzles, in real time. This content spans core subjects like Mathematics, Science, History, and Languages, and is enhanced with Indian cultural and contextual references to maximize student engagement and relatability.

A key function is adaptive difficulty scaling, which analyzes student performance data sourced from a PostgreSQL database. This allows the system to adjust the complexity of generated content and puzzles instantly, ensuring the learning experience remains optimally challenging and highly personalized for each student.

The technical architecture includes a Node.js backend utilizing Socket.io to manage high-performance, real-time multiplayer interactions, ensuring synchronization delays remain under the strict $500\text{ms}$ limit. Game state is stored dynamically in MongoDB. The platform also provides essential teacher oversight capabilities and generates detailed learning analytics, stored in PostgreSQL, for robust assessment and progress tracking.


Setup and Deployment

Prerequisites

1.  Google Gemini API Key (Must be set as an environment variable).
2.  Docker and Docker Compose (Recommended for streamlined database deployment).
3.  Python 3.10+
4.  Node.js 18+

Step 1: Database Setup

Use Docker Compose to launch the necessary MongoDB and PostgreSQL containers.

# In the root directory
docker-compose up -d postgres mongo

The PostgreSQL database (aigame\_progress) requires the following schema initialization for user progress and analytics:

-- Table for storing student performance data for adaptive scaling
CREATE TABLE user_progress (
    user_id VARCHAR(50) PRIMARY KEY,
    grade INT,
    recent_score NUMERIC,
    learning_gaps TEXT
);

-- Table for storing detailed learning outcomes and analytics
CREATE TABLE learning_analytics (
    analytic_id SERIAL PRIMARY KEY,
    user_id VARCHAR(50) REFERENCES user_progress(user_id),
    scenario_id VARCHAR(100),
    is_correct BOOLEAN,
    time_taken INT, -- in milliseconds
    subject VARCHAR(50),
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
Step 2: AI Game Master Service (Python)

This service exposes an API endpoint for generating scenarios.

# Navigate to the Python directory
cd ai_game_master
pip install -r requirements.txt

# Run the Python service
export GEMINI_API_KEY='YOUR_API_KEY'
python game_master_service.py 

Step 3: Backend/Multiplayer Service (Node.js)

This service connects the frontend to the databases and the AI service, handling real-time logic.

# Navigate to the Node.js directory
cd backend
npm install

# Run the Node.js service
node server.js
Step 4: Frontend/Game Client

Configure the game client (Unity or web-based) to connect to the Node.js Socket.io server at `ws://localhost:3000` to initiate games and receive dynamically generated scenarios.
