import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export const generateInterviewQuestions = async (jobTitle: string, candidateName: string) => {
  const prompt = `You are an expert technical interviewer for SUSTAIN ATS. 
  Generate 5 challenging technical interview questions for a candidate named ${candidateName} applying for the position of ${jobTitle}.
  The questions should be specific to the role and focus on technical depth, problem-solving, and cultural fit.
  Return the response in a structured format.`;

  const response = await ai.models.generateContent({
    model: "gemini-2.0-flash-exp",
    contents: prompt,
  });

  return response.text;
};

export const evaluateInterviewResponse = async (question: string, responseText: string) => {
  const prompt = `Evaluate the following interview response for the question: "${question}".
  Candidate Response: "${responseText}"
  Provide a score from 1-10 and a brief summary of strengths and weaknesses.`;

  const response = await ai.models.generateContent({
    model: "gemini-2.0-flash-exp",
    contents: prompt,
  });

  return response.text;
};
