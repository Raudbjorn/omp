import { type } from "@oh-my-pi/omptype";

export const CommandChainFileSchema = type({
	description: "string",
	steps: "string[]",
});

export type CommandChainFile = typeof CommandChainFileSchema.infer;
