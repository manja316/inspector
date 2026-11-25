import { useState } from "react";
import type { Predicate } from "@mcpjam/sdk/predicates";
import { Button } from "@mcpjam/design-system/button";
import {
  MAX_CUSTOM_JUDGES,
  MAX_RUBRIC_CHECK_QUESTIONS,
} from "@/components/shared/session-quality/judge-config";
import {
  hasCodeEvaluatorsCapability,
  hasCustomJudgesCapability,
  hasYesNoRubricQuestionsCapability,
  type SuiteCapabilities,
} from "@/hooks/use-suite-capabilities";
import { areAllChecksValid, ChecksSection } from "../checks-section";
import { RUBRIC_CHECKS_GOAL_OFF_COPY } from "../rubric-checks-judge-card";
import { judgeMode } from "../suite-grading-model";
import type { EvalJudgeConfig } from "../types";
import {
  blankCodeEvaluator,
  MAX_CODE_EVALUATORS,
  type CodeEvaluator,
} from "./code-evaluators-model";
import { CodeEditor } from "./code-evaluators-section";
import { blankJudge } from "./custom-judges-model";
import { JudgeEditor } from "./custom-judges-section";
import { DecisionEditor } from "./decision-questions-section";
import type { MethodAvailability } from "./evaluator-library-browse";
import { EvaluatorLibraryButton } from "./evaluator-library-dialog";
import type { LibraryAddition, LibrarySuiteParts } from "./library-catalog";

export type CodeEvaluatorAuthoring = {
  value: CodeEvaluator[];
  onChange: (next: CodeEvaluator[]) => void;
};

export function SuiteEvaluatorLibrary({
  predicates,
  authorableKinds,
  judgeConfig,
  canEditJudgeConfig,
  code,
  capabilities,
  onAdd,
}: {
  predicates: LibrarySuiteParts["predicates"];
  authorableKinds: readonly Predicate["type"][];
  judgeConfig: EvalJudgeConfig | undefined;
  canEditJudgeConfig: boolean;
  code?: CodeEvaluatorAuthoring;
  capabilities?: SuiteCapabilities | null;
  onAdd: (addition: LibraryAddition) => void;
}) {
  const questions = judgeConfig?.rubricChecks?.questions ?? [];
  const judges = judgeConfig?.customJudges?.judges ?? [];
  const canAskYesNo =
    canEditJudgeConfig && hasYesNoRubricQuestionsCapability(capabilities);
  const canJudge =
    canEditJudgeConfig && hasCustomJudgesCapability(capabilities);
  const canWriteCode = code && hasCodeEvaluatorsCapability(capabilities);
  const goalJudgeOff =
    judgeMode(judgeConfig, capabilities?.judges?.goalCompletion?.policy) ===
    "off";
  const judgeLimit = Math.min(
    MAX_CUSTOM_JUDGES,
    capabilities?.judges?.custom?.maxJudges ?? MAX_CUSTOM_JUDGES,
  );
  const codeLimit = Math.min(
    MAX_CODE_EVALUATORS,
    capabilities?.codeEvaluators?.maxEvaluators ?? MAX_CODE_EVALUATORS,
  );
  const methods: MethodAvailability = {
    assertions: authorableKinds.length
      ? null
      : "No assertion types are available on this deployment.",
    decision: !canAskYesNo
      ? "This suite does not support decision questions."
      : questions.length >= MAX_RUBRIC_CHECK_QUESTIONS
        ? `Remove a question to add another. Each suite can have ${MAX_RUBRIC_CHECK_QUESTIONS} questions.`
        : null,
    judge: !canJudge
      ? "This suite does not support custom judges."
      : judges.length >= judgeLimit
        ? `Remove a judge to add another. Each suite can have ${judgeLimit} judges.`
        : null,
    code: !canWriteCode
      ? "This suite does not support code evaluators."
      : code.value.length >= codeLimit
        ? `Remove a code evaluator to add another. Each suite can have ${codeLimit} code evaluators.`
        : null,
  };

  return (
    <EvaluatorLibraryButton
      suite={{ predicates, questions, judges }}
      support={{ authorableKinds, canAskYesNo, canJudge }}
      onAdd={onAdd}
      judgeLimit={judgeLimit}
      authoring={{
        methods,
        render: (method, onBack) => {
          const add = (addition: Partial<LibraryAddition>) => {
            onAdd({ checks: [], questions: [], judges: [], ...addition });
            onBack();
          };
          switch (method) {
            case "assertions":
              return (
                <AssertionsEditor
                  kinds={authorableKinds}
                  onCancel={onBack}
                  onSave={(checks) => add({ checks })}
                />
              );
            case "decision":
              return (
                <div className="space-y-3">
                  {goalJudgeOff ? (
                    <p className="text-sm text-muted-foreground">
                      {RUBRIC_CHECKS_GOAL_OFF_COPY}
                    </p>
                  ) : null}
                  <DecisionEditor
                    questions={questions}
                    onCancel={onBack}
                    onSave={(question) => add({ questions: [question] })}
                  />
                </div>
              );
            case "judge":
              return (
                <div className="space-y-3">
                  {goalJudgeOff ? (
                    <p className="text-sm text-muted-foreground">
                      Custom judges are paused while the goal-completion judge
                      is off.
                    </p>
                  ) : null}
                  <JudgeEditor
                    suiteId={capabilities?.suiteId}
                    judge={blankJudge(judges.map((judge) => judge.id))}
                    others={judges}
                    onCancel={onBack}
                    onSave={(judge) => add({ judges: [judge] })}
                  />
                </div>
              );
            case "code":
              return code ? (
                <CodeEditor
                  suiteId={capabilities?.suiteId}
                  evaluator={blankCodeEvaluator(code.value)}
                  others={code.value}
                  onCancel={onBack}
                  onSave={(evaluator) => {
                    code.onChange([...code.value, evaluator]);
                    onBack();
                  }}
                />
              ) : null;
          }
        },
      }}
    />
  );
}

function AssertionsEditor({
  kinds,
  onCancel,
  onSave,
}: {
  kinds: readonly Predicate["type"][];
  onCancel: () => void;
  onSave: (checks: Predicate[]) => void;
}) {
  const [checks, setChecks] = useState<Predicate[]>([]);
  const [invalidDraft, setInvalidDraft] = useState(false);
  const [tried, setTried] = useState(false);
  return (
    <div className="space-y-4">
      <ChecksSection
        value={checks}
        onChange={setChecks}
        title=""
        emptyStateText="Choose an assertion type to configure your first check."
        allowedKinds={kinds}
        noun="assertion"
        onDraftValidityChange={setInvalidDraft}
        showAllErrors={tried}
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!checks.length || invalidDraft}
          onClick={() => {
            setTried(true);
            if (areAllChecksValid(checks)) onSave(checks);
          }}
        >
          Add assertions
        </Button>
      </div>
    </div>
  );
}
