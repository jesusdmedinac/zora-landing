export type ZoraCharacterState =
  | 'idle'
  | 'thinking'
  | 'happy'
  | 'curious'
  | 'attention'
  | 'voice'
  | 'sleeping';

export type ZoraReplyState = Exclude<ZoraCharacterState, 'thinking' | 'voice'>;
export type ZoraReaction = 'none' | 'celebrate' | 'remember' | 'attention';
export type GarageCategory = 'VEHICLE' | 'MAINTENANCE' | 'SYMPTOM';

export interface GarageMemory {
  id: string;
  category: GarageCategory;
  content: string;
  createdAt: number;
}

export interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  hasImage?: boolean;
  state?: ZoraReplyState;
  memorySaved?: string;
  createdAt: number;
}

export interface ZoraApiReply {
  reply: string;
  state: ZoraReplyState;
  reaction: ZoraReaction;
  memoryProposal?: {
    category: GarageCategory;
    content: string;
  } | null;
  model?: string;
}
