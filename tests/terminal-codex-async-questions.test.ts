import { expect, test } from "bun:test"
import { CodexAsyncQuestions } from "../packages/feature-terminal/src/services/codex-async-questions"

test("only structured async questions trigger attention and malformed replies leave them pending", () => {
  const questions = new CodexAsyncQuestions()
  const item = {
    type: "agentMessage",
    id: "call",
    text: "Question?",
    questions: [{ title: "Question?" }],
  }
  questions.observeItem(item)
  questions.observeItem({ ...item, delivery: "async", questions: [] })
  questions.observeItem({ ...item, delivery: "async", questions: [{ title: " " }] })
  expect(questions.pending).toBe(false)
  questions.observeItem({ ...item, delivery: "async" })
  expect(questions.pending).toBe(true)
  const reply = {
    questionItemId: '["request_user_input_async","call",0]',
    question: "Question?",
    answer: "Yes",
  }
  const envelope = (value: unknown) =>
    `<send_user_message_question_reply>${JSON.stringify(value)}</send_user_message_question_reply>`
  for (const text of [
    `${envelope(reply)} trailing`,
    "<send_user_message_question_reply>{broken}</send_user_message_question_reply>",
    envelope({ ...reply, questionItemId: "bad" }),
    envelope({ ...reply, questionItemId: '["request_user_input_async","other",0]' }),
    envelope({ ...reply, questionItemId: '["request_user_input_async","call",1]' }),
  ]) {
    questions.observeInput([{ type: "text", text }])
    expect(questions.pending).toBe(true)
  }
  questions.observeInput([{ type: "text", text: " " }])
  expect(questions.pending).toBe(true)
  questions.observeInput([
    { type: "text", text: envelope([reply]) },
    { type: "mention", name: "fixture" },
  ])
  expect(questions.pending).toBe(false)
  questions.observeItem({ ...item, delivery: "async" })
  expect(questions.pending).toBe(false)
})

test("a new ordinary prompt supersedes pending async questions", () => {
  const questions = new CodexAsyncQuestions()
  const item = {
    type: "agentMessage",
    id: "call",
    delivery: "async",
    questions: [{ title: "Choice?" }],
  }
  questions.observeItem(item)
  questions.observeInput([{ type: "text", text: "Continue with the next task" }])
  expect(questions.pending).toBe(false)
  questions.observeItem(item)
  expect(questions.pending).toBe(false)
})
