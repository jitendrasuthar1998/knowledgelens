import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

const RequestSchema = z.object({
  resumeText: z.string().min(20, "Resume content is too short."),
  jdText: z.string().min(20, "Job description is too short."),
});

const AiAtsResponseSchema = z.object({
  score: z.number().min(0).max(100),
  summary: z.string(),
  matchedSkills: z.array(z.string()),
  missingSkills: z.array(z.string()),
  suggestions: z.array(z.string()).max(4),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = RequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request payload." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (
      !apiKey ||
      apiKey.trim() === "" ||
      apiKey === "your_gemini_api_key_here"
    ) {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is not configured. Add it to .env.local to use AI Deep Audit.",
        },
        { status: 503 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

    const prompt = `You are a strict, realistic Senior Technical Recruiter and ATS (Applicant Tracking System) evaluator.
Compare the Candidate Resume against the Target Job Description.

Rules:
1. Extract ONLY real technical skills, frameworks, tools, architecture concepts, and domain competencies from the Job Description.
2. NEVER include locations (e.g., Bangalore), company names, emojis, salary/CTC/notice-period instructions, or generic verbs (e.g., Hiring, Build, Sharing, Willing) as skills.
3. Account for semantic equivalents (e.g., "lazy loading and code splitting" demonstrates "Performance Optimization"; "ARIA attributes and keyboard navigation" demonstrates "Accessibility"; "Next.js App Router" relates to "SSR").
4. Return ONLY valid JSON matching this exact schema:
{
  "score": number (0-100 realistic ATS match score),
  "summary": string (1-2 sentence honest assessment),
  "matchedSkills": string[] (skills from JD demonstrated in resume),
  "missingSkills": string[] (genuine skills/requirements from JD missing or weak in resume),
  "suggestions": string[] (up to 3 concise, actionable bullet/resume edits to boost match)
}

--- JOB DESCRIPTION ---
${parsed.data.jdText.slice(0, 6000)}

--- CANDIDATE RESUME ---
${parsed.data.resumeText.slice(0, 8000)}`;

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    });

    const rawText = response.text?.trim() ?? "";
    const jsonData = JSON.parse(rawText);
    const validated = AiAtsResponseSchema.parse(jsonData);

    return NextResponse.json(validated);
  } catch (error) {
    console.error("ATS AI analysis error:", error);
    return NextResponse.json(
      { error: "Failed to run AI ATS analysis. Please try again." },
      { status: 500 }
    );
  }
}

