export interface HarnessSession {
  phase: 'discovery' | 'confirmed' | 'proposed' | 'approved';
  stack?: string;
  plan?: string;
}
