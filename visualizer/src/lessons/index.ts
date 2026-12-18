import { agentLoop } from './agentLoop';
import { intro } from './intro';
import { lesson0 } from './lesson0';
import { lesson1 } from './lesson1';
import { lesson2 } from './lesson2';
import { lesson3 } from './lesson3';
import { lesson4 } from './lesson4';
import { lesson5 } from './lesson5';
import { lesson6 } from './lesson6';
import { lesson7 } from './lesson7';
import { lesson8 } from './lesson8';
import { lesson9 } from './lesson9';
import type { LessonScript } from './types';

/**
 * Every lesson, in the order learners take them. The two introductions have
 * no number, so lessons 1 to 9 keep the numbers their labs use.
 */
export const lessons: readonly LessonScript[] = [lesson0, agentLoop, intro, lesson1, lesson2, lesson3, lesson4, lesson5, lesson6, lesson7, lesson8, lesson9];
