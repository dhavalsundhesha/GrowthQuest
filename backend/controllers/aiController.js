
import { GoogleGenAI } from "@google/genai";
import User from "../models/User.js";
import Goal from "../models/Goal.js";
import ChatMessage from "../models/ChatMessage.js";
import Library from "../models/Library.js";
import fs from "fs/promises";
import path from "path";

import mongoose from "mongoose";

import PDFQuiz from "../models/PDFQuiz.js";

const getAIContext = async (user) => {
    const goals = await Goal.find({
        userId: user._id,
    })
        .select("title description goalType deadline priority status progress tasks")
        .sort({ createdAt: -1 })
        .limit(20)
        .lean();

    let totalTasks = 0;
    let completedTasks = 0;
    let pendingTasks = 0;

    const goalData = goals.map((goal) => {
        const tasks = goal.tasks || [];

        totalTasks += tasks.length;
        completedTasks += tasks.filter(
            (task) => task.status === "completed"
        ).length;
        pendingTasks += tasks.filter(
            (task) => task.status === "pending"
        ).length;

        return {
            title: goal.title,
            description: goal.description,
            type: goal.goalType,
            deadline: goal.deadline,
            priority: goal.priority,
            status: goal.status,
            progress: goal.progress,
            tasks: tasks.map((task) => ({
                title: task.title,
                deadline: task.deadline,
                priority: task.priority,
                status: task.status,
                estimatedMinutes: task.estimatedMinutes,
                scheduledDate: task.scheduledDate,
            })),
        };
    });

    return {
        user: {
            name: user.name,
            totalXP: user.totalXP,
            currentLevel: user.currentLevel,
            streak: user.streak,
        },
        statistics: {
            totalGoals: goals.length,
            activeGoals: goals.filter((g) => g.status === "active").length,
            completedGoals: goals.filter((g) => g.status === "completed").length,
            totalTasks,
            completedTasks,
            pendingTasks,
        },
        goals: goalData,
    };
};

// GET CHAT HISTORY
export const getChatHistory = async (req, res) => {
    try {
        const history = await ChatMessage.find({
            userId: req.user.userId,
        })
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();

        return res.status(200).json({
            success: true,
            messages: history.reverse(),
        });
    } catch (error) {
        console.error("Chat History Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to load chat history.",
        });
    }
};

// SEND MESSAGE TO AI
export const chatWithAI = async (req, res) => {
    try {
        const { message } = req.body;

        if (!message || typeof message !== "string" || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please enter a message.",
            });
        }

        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return res.status(500).json({
                success: false,
                message: "Gemini API key is not configured.",
            });
        }

        const user = await User.findById(req.user.userId)
            .select("name totalXP currentLevel streak");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found.",
            });
        }

        // Get previous 15 messages
        const previousMessages = await ChatMessage.find({
            userId: user._id,
        })
            .sort({ createdAt: -1 })
            .limit(15)
            .lean();

        previousMessages.reverse();

        const growthContext = await getAIContext(user);

        // Save user's new message
        await ChatMessage.create({
            userId: user._id,
            role: "user",
            message: message.trim(),
        });

        const ai = new GoogleGenAI({ apiKey });

        const contents = [
            ...previousMessages.map((item) => ({
                role: item.role,
                parts: [{ text: item.message }],
            })),
            {
                role: "user",
                parts: [{
                    text: `
            CURRENT GROWTHQUEST DATA:
            ${JSON.stringify(growthContext, null, 2)}

            USER MESSAGE:
            ${message.trim()}
          `,
                }],
            },
        ];

        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents,
            config: {
                systemInstruction: `
          You are GrowthQuest AI Mentor.

          Help the user achieve personal growth and learning goals.

          Use the supplied GrowthQuest data and previous conversation
          to give personalized guidance.

          Remember the conversation context provided in the messages.

          Never invent user goals, tasks, XP or progress.
          Never claim to modify or complete tasks.
          Give practical, friendly, step-by-step advice.
          Reply in the same language as the user.
        `,
            },
        });

        const reply = response.text;

        if (!reply) {
            throw new Error("Gemini returned an empty response.");
        }

        // Save AI response
        await ChatMessage.create({
            userId: user._id,
            role: "model",
            message: reply,
        });

        return res.status(200).json({
            success: true,
            reply,
        });

    } catch (error) {
        console.error("Gemini AI Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "AI Mentor is temporarily unavailable.",
        });
    }
};



const generateWithRetry = async (ai, request, maxAttempts = 4) => {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            return await ai.models.generateContent(request);

        } catch (error) {
            const errorMessage = error.message || "";

            const status = error.status || error.code;

            const isTemporary =
                status === 503 ||
                status === 429 ||
                errorMessage.includes("503") ||
                errorMessage.includes("UNAVAILABLE") ||
                errorMessage.includes("429") ||
                errorMessage.includes("RESOURCE_EXHAUSTED");

            if (!isTemporary || attempt === maxAttempts) {
                throw error;
            }

            const delay = Math.min(
                2000 * Math.pow(2, attempt - 1),
                15000
            );

            console.log(
                `Gemini temporary error (${status}). Retry ${attempt + 1}/${maxAttempts} in ${delay / 1000}s`
            );

            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }
};

export const generateDailyCoach = async (req, res) => {
    try {
        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return res.status(500).json({
                success: false,
                message: "Gemini API key is not configured.",
            });
        }

        // Get logged-in user
        const user = await User.findById(req.user.userId)
            .select("name totalXP currentLevel streak");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found.",
            });
        }

        // Get actual GrowthQuest goals and tasks
        const growthContext = await getAIContext(user);

        // Current date in India
        const today = new Intl.DateTimeFormat("en-IN", {
            dateStyle: "full",
            timeZone: "Asia/Kolkata",
        }).format(new Date());

        const ai = new GoogleGenAI({ apiKey });

        const response = await generateWithRetry(ai, {
            model: "gemini-3.5-flash-lite",

            contents: `
        Today's date: ${today}

        GrowthQuest user data:
        ${JSON.stringify(growthContext, null, 2)}

        Create a personalized daily growth plan for this user.

        Include:
        1. A friendly personalized greeting.
        2. Today's most important pending tasks.
        3. Task priority based on deadlines and importance.
        4. A realistic suggested order for completing tasks.
        5. Estimated time based on available task information.
        6. A short motivation message.

        Only recommend tasks that actually exist in the supplied data.
        Do not invent tasks or change deadlines.
        If there are no pending tasks, congratulate the user and
        suggest reviewing goals or planning the next learning step.

        Reply in the user's language.
        Use clear headings and bullet points.
      `,

            config: {
                systemInstruction: `
          You are GrowthQuest AI Smart Daily Coach.

          Your job is to help users make practical progress
          toward their personal growth goals.

          Use only the supplied GrowthQuest data.
          Never invent XP, levels, goals or tasks.
          Never claim that you completed or modified a task.
          Be encouraging, realistic and specific.
        `,
            },
        });

        const plan = response.text;

        if (!plan) {
            throw new Error("Gemini returned an empty daily plan.");
        }

        return res.status(200).json({
            success: true,
            date: today,
            plan,
        });

    } catch (error) {
        console.error("Daily Coach Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate your daily plan. Please try again.",
        });
    }
};


export const askLibraryPDF = async (req, res) => {
    try {
        const { question, mode } = req.body;
        const { id } = req.params;

        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return res.status(500).json({
                success: false,
                message: "Gemini API key is not configured.",
            });
        }

        // Validate PDF request
        if (
            mode !== "summary" &&
            (!question || typeof question !== "string" || !question.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "Please enter your question.",
            });
        }

        // Find only the logged-in user's document
        const file = await Library.findOne({
            _id: id,
            userId: req.user.userId,
        });

        if (!file) {
            return res.status(404).json({
                success: false,
                message: "PDF not found in your library.",
            });
        }

        if (
            path.extname(file.originalName).toLowerCase() !== ".pdf" ||
            file.mimeType !== "application/pdf"
        ) {
            return res.status(400).json({
                success: false,
                message: "AI Reader currently supports PDF files only.",
            });
        }

        // Read uploaded PDF from local storage
        const filePath = path.join(
            process.cwd(),
            "uploads",
            "library",
            file.storedName
        );

        const pdfBuffer = await fs.readFile(filePath);

        const pdfBase64 = pdfBuffer.toString("base64");

        const ai = new GoogleGenAI({ apiKey });

        const prompt =
            mode === "summary"
                ? `
                    Read this PDF and create a useful study summary.

                    Include:
                    1. Document overview.
                    2. Main topics.
                    3. Important concepts.
                    4. Key points.
                    5. Important definitions.
                    6. Short revision notes.

                    Use only information from the PDF.
                    If something is unclear or missing, say so.
                    Reply in the same language as the user's request.
                `
                : `
                    Answer the following question using the supplied PDF.

                    Question:
                    ${question.trim()}

                    Rules:
                    - Use the PDF as your primary source.
                    - Do not invent information.
                    - If the answer is not present in the PDF,
                      clearly say that.
                    - Explain clearly with relevant details.
                    - Reply in the same language as the question.
                `;

        const response = await generateWithRetry(ai, {
            model: "gemini-3.5-flash-lite",

            contents: [
                {
                    role: "user",
                    parts: [
                        {
                            inlineData: {
                                mimeType: "application/pdf",
                                data: pdfBase64,
                            },
                        },
                        {
                            text: prompt,
                        },
                    ],
                },
            ],
        });

        const reply = response.text;

        if (!reply) {
            throw new Error("Gemini returned an empty PDF response.");
        }

        return res.status(200).json({
            success: true,
            fileName: file.originalName,
            mode,
            reply,
        });

    } catch (error) {
        console.error("AI PDF Reader Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to process this PDF right now. Please try again.",
        });
    }
};



// GENERATE SECURE AI QUIZ FROM PDF
export const generatePDFQuiz = async (req, res) => {
    try {
        const { id } = req.params;

        const questionCount = Math.min(
            Math.max(Number(req.body.questionCount) || 5, 5),
            15
        );

        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return res.status(500).json({
                success: false,
                message: "Gemini API key is not configured."
            });
        }

        // Find PDF belonging to logged-in user
        const file = await Library.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!file) {
            return res.status(404).json({
                success: false,
                message: "PDF not found in your library."
            });
        }

        if (
            path.extname(file.originalName).toLowerCase() !== ".pdf" ||
            file.mimeType !== "application/pdf"
        ) {
            return res.status(400).json({
                success: false,
                message: "Quiz Generator supports PDF files only."
            });
        }

        // Read PDF
        const filePath = path.join(
            process.cwd(),
            "uploads",
            "library",
            file.storedName
        );

        const pdfBuffer = await fs.readFile(filePath);
        const pdfBase64 = pdfBuffer.toString("base64");

        const ai = new GoogleGenAI({ apiKey });

        const response = await generateWithRetry(ai, {
            model: "gemini-3.5-flash-lite",

            contents: [
                {
                    role: "user",
                    parts: [
                        {
                            inlineData: {
                                mimeType: "application/pdf",
                                data: pdfBase64
                            }
                        },
                        {
                            text: `
Generate exactly ${questionCount} multiple-choice quiz questions
based only on the supplied PDF.

Requirements:
1. Each question must have exactly four options.
2. Only one option must be correct.
3. Questions should test understanding.
4. Include a short explanation for every correct answer.
5. Do not invent facts outside the PDF.
6. Use clear and simple language.

Return ONLY valid JSON in this exact structure:

{
  "questions": [
    {
      {
    "questions": [
        {
            "question": "Question text",
            "topic": "Main topic or subject",
            "options": [
                "Option A",
                "Option B",
                "Option C",
                "Option D"
            ],
            "answerIndex": 0,
            "explanation": "Explanation from the PDF"
        }
    ]
}
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answerIndex": 0,
      "explanation": "Explanation from the PDF"
    }
  ]
}

answerIndex must be a number from 0 to 3.

answerIndex must be a number from 0 to 3.

Every question must include a short, meaningful topic name
based on the concept being tested.
Use consistent topic names for related questions.
Do not use "General" unless the topic genuinely cannot
be identified from the PDF.
Do not include Markdown code fences.

Do not include Markdown code fences.
                            `
                        }
                    ]
                }
            ],

            config: {
                responseMimeType: "application/json"
            }
        });

        const rawText = response.text;

        if (!rawText) {
            throw new Error("Gemini returned an empty quiz.");
        }

        const parsed = JSON.parse(rawText);

        if (
            !Array.isArray(parsed.questions) ||
            parsed.questions.length !== questionCount
        ) {
            throw new Error("AI returned an invalid quiz.");
        }

        const validQuestions = parsed.questions.every((item) =>
            typeof item.topic === "string" &&
            item.topic.trim().length > 0 &&
            typeof item.question === "string" &&
            item.question.trim().length > 0 &&

            typeof item.topic === "string" &&
            item.topic.trim().length > 0 &&

            Array.isArray(item.options) &&
            item.options.length === 4 &&
            item.options.every(
                (option) =>
                    typeof option === "string" &&
                    option.trim().length > 0
            ) &&

            Number.isInteger(item.answerIndex) &&
            item.answerIndex >= 0 &&
            item.answerIndex <= 3 &&

            typeof item.explanation === "string"
        );

        if (!validQuestions) {
            throw new Error("AI generated an invalid question format.");
        }

        // Save questions WITH correct answers in MongoDB
        const savedQuiz = await PDFQuiz.create({
            userId: req.user.userId,
            libraryId: file._id,
            fileName: file.originalName,
            questions: parsed.questions.map((item) => ({
                question: item.question.trim(),
                topic: item.topic.trim(),
                options: item.options,
                answerIndex: item.answerIndex,
                explanation: item.explanation
            }))
        });

        // Never send answerIndex to frontend
        const safeQuestions = savedQuiz.questions.map((item) => ({
            question: item.question,
            topic: item.topic,
            options: item.options
        }));

        return res.status(200).json({
            success: true,
            quizId: savedQuiz._id,
            fileName: file.originalName,
            totalQuestions: safeQuestions.length,
            questions: safeQuestions
        });

    } catch (error) {
        console.error("AI PDF Quiz Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate quiz. Please try again."
        });
    }
};



// SUBMIT PDF QUIZ AND AWARD XP ONCE
export const submitPDFQuiz = async (req, res) => {
    try {
        const { quizId } = req.params;
        const { answers } = req.body;

        if (!mongoose.Types.ObjectId.isValid(quizId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid quiz ID."
            });
        }

        if (!Array.isArray(answers)) {
            return res.status(400).json({
                success: false,
                message: "Please submit your answers."
            });
        }

        // Find quiz belonging to logged-in user
        const quiz = await PDFQuiz.findOne({
            _id: quizId,
            userId: req.user.userId
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: "Quiz not found."
            });
        }

        if (quiz.status === "submitted") {
            return res.status(409).json({
                success: false,
                alreadySubmitted: true,
                message: "This quiz has already been submitted. XP cannot be awarded again."
            });
        }

        if (answers.length !== quiz.questions.length) {
            return res.status(400).json({
                success: false,
                message: "Please answer all quiz questions."
            });
        }

        const validAnswers = answers.every(
            answer =>
                Number.isInteger(answer) &&
                answer >= 0 &&
                answer <= 3
        );

        if (!validAnswers) {
            return res.status(400).json({
                success: false,
                message: "Invalid answer selection."
            });
        }

        // Calculate score on the backend
        const correctCount = quiz.questions.filter(
            (question, index) =>
                question.answerIndex === answers[index]
        ).length;

        const totalQuestions = quiz.questions.length;
        const percentage = Math.round(
            (correctCount / totalQuestions) * 100
        );

        // XP reward
        let xpEarned = 0;

        if (correctCount === totalQuestions) {
            xpEarned = 20;
        } else if (percentage >= 60) {
            xpEarned = 10;
        } else if (correctCount > 0) {
            xpEarned = 5;
        }

        // Atomically claim quiz submission.
        // Only one request can change pending -> submitted.
        const submittedQuiz = await PDFQuiz.findOneAndUpdate(
            {
                _id: quizId,
                userId: req.user.userId,
                status: "pending"
            },
            {
                $set: {
                    status: "submitted",
                    score: correctCount,
                    xpAwarded: xpEarned,
                    submittedAt: new Date(),
                    selectedAnswers: answers,
                }
            },
            { new: true }
        );

        if (!submittedQuiz) {
            return res.status(409).json({
                success: false,
                alreadySubmitted: true,
                message: "This quiz has already been submitted."
            });
        }

        // Award XP only after successful atomic submission
        const user = await User.findByIdAndUpdate(
            req.user.userId,
            { $inc: { totalXP: xpEarned } },
            { new: true }
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        // Same level formula as GrowthQuest task completion
        user.currentLevel = Math.min(
            5,
            Math.floor(user.totalXP / 100) + 1
        );

        await user.save();

        // Reveal correct answers only after submission
        const results = quiz.questions.map((question, index) => ({
            question: question.question,
            topic: question.topic || "General",
            options: question.options,
            selectedIndex: answers[index],
            correctIndex: question.answerIndex,
            isCorrect: answers[index] === question.answerIndex,
            explanation: question.explanation
        }));

        return res.status(200).json({
            success: true,
            message: "Quiz submitted successfully!",
            score: correctCount,
            totalQuestions,
            percentage,
            xpEarned,
            totalXP: user.totalXP,
            currentLevel: user.currentLevel,
            results
        });

    } catch (error) {
        console.error("Submit PDF Quiz Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to submit quiz. Please try again."
        });
    }
};


// GET QUIZ HISTORY AND PERFORMANCE
export const getQuizHistory = async (req, res) => {
    try {
        const userId = req.user.userId;

        // Get all submitted quizzes of logged-in user
        const quizzes = await PDFQuiz.find({
            userId,
            status: "submitted"
        })
            .sort({ submittedAt: -1 })
            .select("fileName questions score xpAwarded submittedAt")
            .lean();

        const totalQuizzes = quizzes.length;

        const totalQuestions = quizzes.reduce(
            (sum, quiz) => sum + quiz.questions.length,
            0
        );

        const totalCorrect = quizzes.reduce(
            (sum, quiz) => sum + (quiz.score || 0),
            0
        );

        const totalXP = quizzes.reduce(
            (sum, quiz) => sum + (quiz.xpAwarded || 0),
            0
        );

        const averageScore = totalQuestions > 0
            ? Math.round((totalCorrect / totalQuestions) * 100)
            : 0;

        const bestQuiz = quizzes.reduce((best, quiz) => {
            const percentage = quiz.questions.length > 0
                ? Math.round(
                    ((quiz.score || 0) / quiz.questions.length) * 100
                )
                : 0;

            if (!best || percentage > best.percentage) {
                return {
                    fileName: quiz.fileName,
                    score: quiz.score || 0,
                    totalQuestions: quiz.questions.length,
                    percentage
                };
            }

            return best;
        }, null);

        const history = quizzes.map((quiz) => ({
            _id: quiz._id,
            fileName: quiz.fileName,
            score: quiz.score,
            totalQuestions: quiz.questions.length,
            percentage: quiz.questions.length > 0
                ? Math.round(
                    ((quiz.score || 0) / quiz.questions.length) * 100
                )
                : 0,
            xpEarned: quiz.xpAwarded,
            submittedAt: quiz.submittedAt
        }));

        return res.status(200).json({
            success: true,
            statistics: {
                totalQuizzes,
                totalQuestions,
                totalCorrect,
                averageScore,
                totalXP,
                bestQuiz
            },
            history
        });

    } catch (error) {
        console.error("Quiz History Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to load quiz history."
        });
    }
};



// GET WEAK TOPICS AND TOPIC-WISE PERFORMANCE
export const getWeakTopics = async (req, res) => {
    try {
        const userId = req.user.userId;

        // Get submitted quizzes of logged-in user
        const quizzes = await PDFQuiz.find({
            userId,
            status: "submitted"
        })
            .select("questions selectedAnswers")
            .lean();

        const topicStats = {};

        quizzes.forEach((quiz) => {
            // Skip old quizzes without saved selected answers
            if (
                !Array.isArray(quiz.selectedAnswers) ||
                quiz.selectedAnswers.length !== quiz.questions.length
            ) {
                return;
            }

            quiz.questions.forEach((question, index) => {
                const topic = (question.topic || "General").trim();
                const selectedAnswer = quiz.selectedAnswers[index];

                if (!topicStats[topic]) {
                    topicStats[topic] = {
                        topic,
                        totalQuestions: 0,
                        correctAnswers: 0,
                        wrongAnswers: 0
                    };
                }

                topicStats[topic].totalQuestions++;

                if (selectedAnswer === question.answerIndex) {
                    topicStats[topic].correctAnswers++;
                } else {
                    topicStats[topic].wrongAnswers++;
                }
            });
        });

        const topics = Object.values(topicStats).map((item) => {
            const accuracy = Math.round(
                (item.correctAnswers / item.totalQuestions) * 100
            );

            let status = "Developing";

            if (accuracy >= 80) {
                status = "Strong";
            } else if (accuracy < 60) {
                status = "Weak";
            }

            return {
                ...item,
                accuracy,
                status
            };
        });

        // Show weakest topics first
        topics.sort((a, b) => a.accuracy - b.accuracy);

        const weakTopics = topics.filter(
            (item) => item.status === "Weak"
        );

        return res.status(200).json({
            success: true,
            totalTopics: topics.length,
            weakTopicsCount: weakTopics.length,
            topics,
            weakTopics
        });

    } catch (error) {
        console.error("Weak Topics Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to analyze weak topics."
        });
    }
};

// AI PERSONALIZED STUDY RECOMMENDATIONS
export const getStudyRecommendations = async (req, res) => {
    try {
        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return res.status(500).json({
                success: false,
                message: "Gemini API key is not configured."
            });
        }

        const user = await User.findById(req.user.userId)
            .select("name totalXP currentLevel streak");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        // Get submitted quiz data
        const quizzes = await PDFQuiz.find({
            userId: user._id,
            status: "submitted"
        })
            .select("fileName questions selectedAnswers score submittedAt")
            .sort({ submittedAt: -1 })
            .lean();

        if (quizzes.length === 0) {
            return res.status(200).json({
                success: true,
                message: "Complete your first quiz to receive personalized recommendations.",
                recommendations: []
            });
        }

        // Analyze topic performance
        const topicStats = {};

        quizzes.forEach((quiz) => {
            if (
                !Array.isArray(quiz.selectedAnswers) ||
                quiz.selectedAnswers.length !== quiz.questions.length
            ) {
                return;
            }

            quiz.questions.forEach((question, index) => {
                const topic = (question.topic || "General").trim();

                if (!topicStats[topic]) {
                    topicStats[topic] = {
                        topic,
                        totalQuestions: 0,
                        correctAnswers: 0,
                        wrongAnswers: 0
                    };
                }

                topicStats[topic].totalQuestions++;

                if (
                    quiz.selectedAnswers[index] === question.answerIndex
                ) {
                    topicStats[topic].correctAnswers++;
                } else {
                    topicStats[topic].wrongAnswers++;
                }
            });
        });

        const topics = Object.values(topicStats).map((item) => {
            const accuracy = Math.round(
                (item.correctAnswers / item.totalQuestions) * 100
            );

            return {
                ...item,
                accuracy,
                status:
                    accuracy >= 80
                        ? "Strong"
                        : accuracy < 60
                            ? "Weak"
                            : "Developing"
            };
        });

        if (topics.length === 0) {
            return res.status(200).json({
                success: true,
                message: "No topic performance data is available yet.",
                recommendations: []
            });
        }

        topics.sort((a, b) => a.accuracy - b.accuracy);

        const ai = new GoogleGenAI({ apiKey });

        const response = await generateWithRetry(ai, {
            model: "gemini-3.5-flash-lite",

            contents: `
Create personalized learning recommendations for this GrowthQuest user.

USER:
${JSON.stringify({
                name: user.name,
                level: user.currentLevel,
                totalXP: user.totalXP,
                streak: user.streak
            })}

ACTUAL QUIZ TOPIC PERFORMANCE:
${JSON.stringify(topics, null, 2)}

Create recommendations based ONLY on these actual results.

Rules:
1. Prioritize topics with accuracy below 60%.
2. Give revision advice for Developing topics.
3. Suggest advanced practice for Strong topics.
4. Never invent quiz scores or claim the user completed a mission.
5. Make each study plan realistic and actionable.
6. Include one practical daily mission per topic.
7. Keep language simple and encouraging.

Return ONLY valid JSON in this format:

{
  "summary": "Short personalized learning summary",
  "recommendations": [
    {
      "topic": "Topic name",
      "priority": "High",
      "accuracy": 40,
      "reason": "Why this topic needs attention",
      "studyPlan": [
        "First study step",
        "Second study step",
        "Third study step"
      ],
      "dailyMission": "A practical task to complete today",
      "estimatedMinutes": 30
    }
  ]
}

Priority must be High, Medium or Low.
Accuracy must match the supplied topic data.
estimatedMinutes must be a number between 5 and 120.
`,

            config: {
                responseMimeType: "application/json"
            }
        });

        if (!response.text) {
            throw new Error("Gemini returned an empty recommendation.");
        }

        const parsed = JSON.parse(response.text);

        if (
            !Array.isArray(parsed.recommendations) ||
            typeof parsed.summary !== "string"
        ) {
            throw new Error("Invalid AI recommendation format.");
        }

        return res.status(200).json({
            success: true,
            summary: parsed.summary,
            recommendations: parsed.recommendations
        });


    } catch (error) {
        console.error("Study Recommendations Error:", error.message);

        // FALLBACK: Generate recommendations without Gemini
        try {
            const quizzes = await PDFQuiz.find({
                userId: req.user.userId,
                status: "submitted"
            })
                .select("questions selectedAnswers")
                .lean();

            const topicStats = {};

            quizzes.forEach((quiz) => {
                if (
                    !Array.isArray(quiz.selectedAnswers) ||
                    quiz.selectedAnswers.length !== quiz.questions.length
                ) {
                    return;
                }

                quiz.questions.forEach((question, index) => {
                    const topic = (question.topic || "General").trim();

                    if (!topicStats[topic]) {
                        topicStats[topic] = {
                            topic,
                            totalQuestions: 0,
                            correctAnswers: 0,
                            wrongAnswers: 0
                        };
                    }

                    topicStats[topic].totalQuestions++;

                    if (quiz.selectedAnswers[index] === question.answerIndex) {
                        topicStats[topic].correctAnswers++;
                    } else {
                        topicStats[topic].wrongAnswers++;
                    }
                });
            });

            const recommendations = Object.values(topicStats)
                .map((item) => {
                    const accuracy = Math.round(
                        (item.correctAnswers / item.totalQuestions) * 100
                    );

                    const priority =
                        accuracy < 60 ? "High" :
                            accuracy < 80 ? "Medium" : "Low";

                    return {
                        topic: item.topic,
                        priority,
                        accuracy,
                        reason:
                            accuracy < 60
                                ? "This topic needs more revision based on your quiz performance."
                                : accuracy < 80
                                    ? "You understand this topic, but more practice can improve your accuracy."
                                    : "You are performing well. Try advanced practice to strengthen your knowledge.",

                        studyPlan: [
                            `Revise the important concepts of ${item.topic}.`,
                            `Practice questions related to ${item.topic}.`,
                            "Take a short revision quiz and review incorrect answers."
                        ],

                        dailyMission:
                            `Spend 30 minutes revising ${item.topic} and practicing questions.`,

                        estimatedMinutes: 30
                    };
                })
                .sort((a, b) => a.accuracy - b.accuracy);

            return res.status(200).json({
                success: true,
                fallback: true,
                summary: "Personalized recommendations generated from your actual quiz performance. AI recommendations are temporarily unavailable.",
                message: "Showing performance-based study recommendations.",
                recommendations
            });

        } catch (fallbackError) {
            console.error(
                "Study Recommendations Fallback Error:",
                fallbackError.message
            );

            return res.status(500).json({
                success: false,
                message: "Unable to load study recommendations right now."
            });
        }
    }
};


