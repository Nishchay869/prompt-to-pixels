import { describe, expect, it } from "vitest";
import { createParser } from "@openuidev/react-lang";
import { agentInputLibrary } from "@/components/openui/library";
import { toAnswer, toProgram } from "@/components/openui/program";
import type { AgentInputRequestItem } from "@/lib/types";

const clarification: AgentInputRequestItem = {
  id: "req_1",
  type: "fal.input_request",
  status: "pending",
  kind: "clarification",
  prompt: 'Quick "question": format?\nPick one.',
  questions: [
    {
      id: "format",
      text: "Which format?",
      multiple: false,
      allow_text: true,
      options: [
        { id: "square", label: "Square 1:1" },
        { id: "portrait", label: "Portrait 9:16" },
      ],
    },
    {
      id: "mood",
      text: "Mood?",
      multiple: true,
      allow_text: false,
      options: [
        { id: "warm", label: "Warm" },
        { id: "cool", label: "Cool" },
      ],
    },
  ],
};

const parse = (program: string) =>
  createParser(agentInputLibrary.toJSONSchema(), agentInputLibrary.root).parse(program);

describe("agent input → OpenUI Lang", () => {
  it("produces a program the OpenUI parser accepts, with escaping", () => {
    const program = toProgram(clarification, agentInputLibrary);
    const parsed = parse(program);
    expect(parsed.meta.errors).toEqual([]);
    expect(parsed.root?.typeName).toBe("AgentInput");
    expect(program).toContain('\\"question\\"');
  });

  it("renders approvals as an ApprovalPanel", () => {
    const program = toProgram(
      {
        id: "req_2",
        type: "fal.input_request",
        status: "pending",
        kind: "approval",
        prompt: "Spend $0.40 on video?",
        target: { item_id: "x", revision: 1 },
        accepted_answers: ["approve"],
      },
      agentInputLibrary,
    );
    expect(parse(program).meta.errors).toEqual([]);
    expect(program).toContain("ApprovalPanel");
  });
});

describe("OpenUI form state → AgentAnswer", () => {
  it("keeps only offered options, one when single-choice, text only when allowed", () => {
    const answer = toAnswer(clarification, {
      req_1: {
        format: { value: ["portrait", "square"] },
        format__text: { value: "  for reels  " },
        mood: { value: ["warm", "warm", "bogus", "cool"] },
        mood__text: { value: "ignored" },
      },
    });
    expect(answer).toEqual({
      kind: "answers",
      answers: [
        { question_id: "format", selected_option_ids: ["portrait"], text: "for reels" },
        { question_id: "mood", selected_option_ids: ["warm", "cool"] },
      ],
    });
  });

  it("reports the first unanswered question", () => {
    expect(toAnswer(clarification, { req_1: { format: { value: [] } } })).toBe("Answer “Which format?” to continue.");
  });
});
