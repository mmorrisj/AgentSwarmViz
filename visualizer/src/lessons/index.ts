import { lesson0 } from './lesson0';
import { lesson1 } from './lesson1';
import { lesson2 } from './lesson2';
import { lesson3 } from './lesson3';
import { lesson4 } from './lesson4';
import { lesson5 } from './lesson5';
import { lesson6 } from './lesson6';
import type { LessonScript } from './types';

/** Every lesson, in the order learners take them. */
export const lessons: readonly LessonScript[] = [lesson0, lesson1, lesson2, lesson3, lesson4, lesson5, lesson6];
