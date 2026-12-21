export interface NewFeedback {
  message: string;
  email?: string;
}

export interface Feedback extends NewFeedback {
  id: number;
  createdAt: string;
}
