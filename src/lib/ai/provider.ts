export type AiChatTurn = { role: "USER" | "ASSISTANT"; content: string };

export type AiChatRequest = {
  history: AiChatTurn[];
  message: string;
  context: unknown;
};

/** Provider-neutral chat boundary; feature code does not depend on a vendor SDK. */
export interface AiChatProvider {
  complete(request: AiChatRequest): Promise<string>;
}
