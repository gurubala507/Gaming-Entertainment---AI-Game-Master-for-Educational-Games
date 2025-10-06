# ai_game_master/game_master_service.py

import os
import json
from google import genai
from google.genai import types

# --- Configuration ---
# Set GEMINI_API_KEY environment variable
client = genai.Client()
MODEL = 'gemini-2.5-pro' # Best for complex generation and reasoning

# --- Utility Functions ---

def create_prompt_for_scenario(subject, topic, grade_level, difficulty_context, student_profile):
    """
    Constructs a detailed prompt for the Gemini model to generate a curriculum-aligned scenario.
    """
    return f"""
    You are an AI Game Master for an educational game platform for Indian students.
    Generate a challenging and engaging single-player or multiplayer game scenario.
    
    **CONTEXT & CONSTRAINTS:**
    - **Subject/Topic:** {subject} - {topic}
    - **Grade Level (Indian Context):** {grade_level}
    - **Difficulty Scaling Context:** {difficulty_context} (e.g., 'Easy - focus on definition recall', 'Hard - requires multi-step problem-solving and application of concepts')
    - **Cultural Alignment:** Incorporate relevant Indian cultural references, historical figures, or regional context to enhance relatability and engagement.
    - **Game Type:** Adventure/Puzzle
    - **Output Format:** Strict JSON structure as defined below.
    - **Constraint:** Ensure the solution time for the core puzzle is less than 10 seconds for a focused, small scenario.
    
    **STUDENT PROFILE (for personalization/adaptation):**
    - Recent Performance: {student_profile.get('recent_score', 'Average')}
    - Learning Gaps: {student_profile.get('gaps', 'None reported')}
    
    **TASK:**
    1. Create a compelling **storyline introduction**.
    2. Design a single **challenging puzzle** that directly tests the {topic} concept.
    3. Provide the **correct answer/solution** for system validation.
    4. Provide the **educational objective** for assessment.

    **JSON OUTPUT SCHEMA:**
    {{
      "scenario_id": "math_alg_001",
      "story_intro": "<Engaging storyline tied to Indian context, e.g., 'You are a young historian needing to decipher an ancient Indus Valley script...'>",
      "puzzle_type": "Question/Riddle/Calculation",
      "puzzle_content": "<The problem or puzzle based on the subject/topic.>",
      "correct_answer": "<The precise solution to the puzzle>",
      "educational_objective": "Aligns with NCERT/National Standards on {topic}.",
      "difficulty_level": "{difficulty_context.split(' ')[0]}" 
    }}
    """

def generate_educational_scenario(subject, topic, grade_level, difficulty_context, student_profile):
    """
    Calls the Gemini API to generate the game content.
    """
    prompt = create_prompt_for_scenario(subject, topic, grade_level, difficulty_context, student_profile)
    
    try:
        response = client.models.generate_content(
            model=MODEL,
            contents=[prompt],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema={
                    "type": "object",
                    "properties": {
                        "scenario_id": {"type": "string"},
                        "story_intro": {"type": "string"},
                        "puzzle_type": {"type": "string"},
                        "puzzle_content": {"type": "string"},
                        "correct_answer": {"type": "string"},
                        "educational_objective": {"type": "string"},
                        "difficulty_level": {"type": "string"},
                    },
                    "required": ["scenario_id", "story_intro", "puzzle_content", "correct_answer"]
                }
            )
        )
        # Parse the JSON string from the response
        return json.loads(response.text)
        
    except Exception as e:
        print(f"Error generating content: {e}")
        # Fallback to a static, pre-defined scenario (essential for a production system)
        return {"error": "Generation Failed", "fallback_scenario": "Load from static resources..."}


# --- Example Usage (Integration with Node.js Backend) ---
if __name__ == "__main__":
    # Example student profile (would come from PostgreSQL via the Node.js backend)
    example_student = {
        'recent_score': '75%',
        'gaps': 'Quadratic Equations, Mughal History',
        'grade': 9
    }
    
    # Example request from the Node.js backend
    new_scenario = generate_educational_scenario(
        subject="Mathematics",
        topic="Linear Equations",
        grade_level=example_student['grade'],
        difficulty_context="Medium - Requires solving for two variables.",
        student_profile=example_student
    )
    
    print("\n--- GENERATED SCENARIO (JSON sent to Node.js Backend) ---")
    print(json.dumps(new_scenario, indent=2))