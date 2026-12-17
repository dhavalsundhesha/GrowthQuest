
import express from "express";
import protect from "../middleware/authMiddleware.js";

import {
    chatWithAI,
    getChatHistory,
    generateDailyCoach,
    askLibraryPDF,
    generatePDFQuiz,
    submitPDFQuiz,
    getQuizHistory,
    getWeakTopics,
    getStudyRecommendations
} from "../controllers/aiController.js";

const router = express.Router();

router.use(protect);

router.get("/history", getChatHistory);
router.post("/chat", chatWithAI);
router.post("/daily-coach", generateDailyCoach);

router.post("/pdf/:id/ask", askLibraryPDF);
router.post("/pdf/:id/quiz", generatePDFQuiz);
router.post("/pdf/quiz/:quizId/submit", submitPDFQuiz);

router.get("/pdf/quiz/history", getQuizHistory);
router.get("/pdf/quiz/weak-topics", getWeakTopics);

// AI PERSONALIZED STUDY RECOMMENDATIONS
router.get(
    "/pdf/quiz/recommendations",
    getStudyRecommendations
);

export default router;
