import Anthropic from "@anthropic-ai/sdk";

export interface ReviewInput {
  diff: string;
  prTitle: string;
  prBody: string;
  repoName: string;
}

export interface ReviewResult {
  review: string;
  inputTokens: number;
  outputTokens: number;
}

const SYSTEM_PROMPT = `You are an expert senior software engineer conducting a thorough code review. Your goal is to provide actionable, constructive feedback that helps developers improve code quality, catch bugs, and follow best practices.

When reviewing a pull request diff, you should:

1. **Summary**: Start with a brief 2-3 sentence summary of what the PR does.

2. **Issues Found**: Categorize and list any problems:
   - 🔴 **Critical**: Bugs, security vulnerabilities, data loss risks
   - 🟡 **Warning**: Performance issues, poor error handling, code smells
   - 🔵 **Suggestion**: Style improvements, refactoring opportunities, best practices

3. **Code Quality Assessment**:
   - Readability and maintainability
   - Test coverage considerations
   - Documentation needs

4. **Positive Feedback**: Acknowledge what was done well.

5. **Overall Verdict**: One of: ✅ Approve | ⚠️ Approve with suggestions | ❌ Request changes

Format your review using Markdown for clarity. Be specific and reference line numbers or code snippets when relevant. Be constructive and respectful — the goal is to help, not criticize.

Keep the review focused and practical. If the diff is large, prioritize the most important findings.`;

const MAX_DIFF_CHARS = 40000;

function getAnthropicClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("Missing ANTHROPIC_API_KEY");
  }

  return new Anthropic({ apiKey });
}

export async function reviewPullRequest(input: ReviewInput): Promise<ReviewResult> {
  const { diff, prTitle, prBody, repoName } = input;
  const trimmedDiff =
    diff.length > MAX_DIFF_CHARS
      ? `${diff.slice(0, MAX_DIFF_CHARS)}\n... (diff truncated for length)`
      : diff;

  const userMessage = `Please review the following pull request:

**Repository**: ${repoName}
**PR Title**: ${prTitle}
**PR Description**: ${prBody || "No description provided."}

**Diff**:
\`\`\`diff
${trimmedDiff}
\`\`\`

Please provide a thorough code review following the guidelines in your system prompt.`;

  const response = await getAnthropicClient().messages.create({
    model: "claude-opus-4-7",
    max_tokens: 4096,
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [
      {
        role: "user",
        content: userMessage,
      },
    ],
  });

  const textContent = response.content.find((block) => block.type === "text");
  if (!textContent || textContent.type !== "text") {
    throw new Error("No text content in Claude response");
  }

  return {
    review: textContent.text,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
  };
}
