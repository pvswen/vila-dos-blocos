import type { CurriculumData, SaveProfile, SkillId } from '../learning/types';

export interface MinigameResult {
  skillId: SkillId;
  minigameId: string;
  stars: number;
  coins: number;
  stickerId?: string;
  title: string;
  summary: string;
}

export interface MinigameProps {
  profile: SaveProfile;
  curriculum: CurriculumData;
  onAttempt: (skillId: SkillId, correct: boolean) => void;
  onComplete: (result: MinigameResult) => void;
  onClose: () => void;
}
