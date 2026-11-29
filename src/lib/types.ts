// One message in the chat between the learner ("user") and the mentor ("assistant").
export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};
