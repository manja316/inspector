import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@mcpjam/design-system/button";
import type { RubricCheckQuestion } from "@/components/shared/session-quality/judge-config";
import {
  blankRubricCheckQuestion,
  rubricCheckQuestionError,
  withQuestionLabel,
  withRubricChecks,
} from "../rubric-checks-model";
import { QuestionEditor } from "../rubric-checks-judge-card";
import type { EvalJudgeConfig } from "../types";
import { useEvaluatorLibraryEnabled } from "./evaluator-library-flag";

export function DecisionQuestionsSection({
  judgeConfig,
  onChange,
}: {
  judgeConfig: EvalJudgeConfig | undefined;
  onChange: (next: EvalJudgeConfig) => void;
}) {
  const libraryEnabled = useEvaluatorLibraryEnabled();
  const [editingId, setEditingId] = useState<string | null>(null);
  const questions = judgeConfig?.rubricChecks?.questions ?? [];
  const authored = questions.filter((question) => !question.evaluator);
  const save = (questions: RubricCheckQuestion[]) => {
    onChange(withRubricChecks(judgeConfig, { questions }));
    setEditingId(null);
  };
  if (!libraryEnabled || authored.length === 0) return null;
  return (
    <section
      aria-label="Decision questions"
      className="rounded-lg border border-border p-3"
    >
      <h4 className="text-sm font-medium">Decision questions</h4>
      <ul className="divide-y divide-border">
        {authored.map((question) => (
          <li key={question.id} className="py-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium break-words">
                  {question.label}
                </p>
                <p className="text-xs break-words text-muted-foreground">
                  {question.instructions}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${question.label}`}
                  onClick={() => setEditingId(question.id)}
                >
                  <Pencil aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${question.label}`}
                  onClick={() =>
                    save(
                      questions.filter((current) => current.id !== question.id),
                    )
                  }
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            </div>
            {editingId === question.id ? (
              <div className="mt-3">
                <DecisionEditor
                  initialQuestion={question}
                  questions={questions.filter(
                    (current) => current.id !== question.id,
                  )}
                  onCancel={() => setEditingId(null)}
                  onSave={(draft) =>
                    save(
                      questions.map((current) =>
                        current.id === question.id ? draft : current,
                      ),
                    )
                  }
                />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

const QUESTION_TYPES = [
  { kind: "yesno", label: "Yes/no" },
  { kind: "choice", label: "Choice" },
  { kind: "score", label: "Score" },
] as const;

export function DecisionEditor({
  initialQuestion,
  questions,
  onCancel,
  onSave,
}: {
  initialQuestion?: RubricCheckQuestion;
  questions: RubricCheckQuestion[];
  onCancel: () => void;
  onSave: (question: RubricCheckQuestion) => void;
}) {
  const [question, setQuestion] = useState(
    () => initialQuestion ?? blankRubricCheckQuestion("yesno", questions),
  );
  const [tried, setTried] = useState(false);
  const error = rubricCheckQuestionError(question, questions.length, [
    ...questions,
    question,
  ]);

  return (
    <div className="space-y-3">
      <div
        role="group"
        aria-label="Question type"
        className="flex flex-wrap gap-2"
      >
        {QUESTION_TYPES.map(({ kind, label }) => (
          <Button
            key={kind}
            type="button"
            variant={question.kind === kind ? "secondary" : "outline"}
            aria-pressed={question.kind === kind}
            size="sm"
            onClick={() => {
              if (kind === question.kind) return;
              const { id, label, instructions } = question;
              setQuestion({
                ...blankRubricCheckQuestion(kind, questions),
                id,
                label,
                instructions,
              });
              setTried(false);
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      <QuestionEditor
        index={0}
        question={question}
        error={tried ? error : undefined}
        disabled={false}
        onChange={setQuestion}
        onLabelChange={(label) =>
          setQuestion(withQuestionLabel(question, label, questions))
        }
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            setTried(true);
            if (!error) onSave(question);
          }}
        >
          {initialQuestion ? "Save question" : "Add question"}
        </Button>
      </div>
    </div>
  );
}
